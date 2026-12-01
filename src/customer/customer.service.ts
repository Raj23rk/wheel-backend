import {
  Injectable,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { JwtService } from '@nestjs/jwt';
import { Customer, CustomerDocument } from '../schemas/customer.schema';
import { Campaign, CampaignDocument } from '../schemas/campaign.schema';
import { SpinRecord, SpinRecordDocument } from '../schemas/spin-record.schema';
import { RegisterCustomerDto } from './dto/register-customer.dto';

@Injectable()
export class CustomerService {
  private readonly logger = new Logger(CustomerService.name);

  constructor(
    @InjectModel(Customer.name) private customerModel: Model<CustomerDocument>,
    @InjectModel(Campaign.name) private campaignModel: Model<CampaignDocument>,
    @InjectModel(SpinRecord.name) private spinRecordModel: Model<SpinRecordDocument>,
    private jwtService: JwtService,
  ) {}

  /**
   * Register a customer directly with Contact Details (No OTP required).
   * Generates a customer JWT token to allow immediate spinning.
   */
  async register(dto: RegisterCustomerDto) {
    const name = dto.name?.trim();
    if (!name) {
      throw new BadRequestException('Customer name is required');
    }

    const cleanPhone = dto.phone ? dto.phone.replace(/[\s\-\(\)]/g, '').trim() : '';
    if (!cleanPhone || cleanPhone.length < 7) {
      throw new BadRequestException('Please enter a valid phone number');
    }

    const cleanEmail = dto.email ? dto.email.trim().toLowerCase() : '';

    // Resolve campaign
    let resolvedCampaignId: Types.ObjectId | undefined;
    if (dto.campaignId && dto.campaignId !== 'default' && Types.ObjectId.isValid(dto.campaignId)) {
      resolvedCampaignId = new Types.ObjectId(dto.campaignId);
    } else {
      const activeCampaign = await this.campaignModel
        .findOne({ isActive: true })
        .sort({ createdAt: -1 })
        .exec();
      if (activeCampaign) {
        resolvedCampaignId = activeCampaign._id as Types.ObjectId;
      }
    }

    // Build identifier conditions
    const orConditions: any[] = [{ phone: cleanPhone }];
    if (cleanEmail) {
      orConditions.push({ email: cleanEmail });
    }

    // Check if customer already spun for this campaign
    const query: any = { $or: orConditions };
    if (resolvedCampaignId) {
      query.campaignId = resolvedCampaignId;
    }

    let existingCustomer = await this.customerModel.findOne(query).exec();

    // Also check spin records in case customer was recorded previously
    const spinQuery: any = {
      $or: [
        { customerPhone: cleanPhone },
        ...(cleanEmail ? [{ customerEmail: cleanEmail }] : []),
      ],
    };
    if (resolvedCampaignId) {
      spinQuery.campaignId = resolvedCampaignId;
    }
    const existingSpin = await this.spinRecordModel.findOne(spinQuery).exec();

    if ((existingCustomer && existingCustomer.hasSpun) || existingSpin) {
      return {
        success: false,
        alreadySpun: true,
        message: 'This contact number or email has already completed a lucky spin for this campaign.',
        customer: existingCustomer || {
          name,
          phone: cleanPhone,
          email: cleanEmail,
          hasSpun: true,
          wonPrize: existingSpin?.result,
        },
      };
    }

    // If customer already registered in this campaign but hasn't spun yet, update record
    if (existingCustomer) {
      existingCustomer.name = name;
      if (cleanEmail) existingCustomer.email = cleanEmail;
      await existingCustomer.save();
    } else {
      // Create new customer registration
      existingCustomer = new this.customerModel({
        name,
        phone: cleanPhone,
        email: cleanEmail,
        campaignId: resolvedCampaignId,
        hasSpun: false,
      });
      await existingCustomer.save();
    }

    // Generate Customer JWT Token
    const payload = {
      sub: existingCustomer._id.toString(),
      name: existingCustomer.name,
      phone: existingCustomer.phone,
      email: existingCustomer.email || '',
      type: 'customer',
    };

    const token = this.jwtService.sign(payload, { expiresIn: '2h' });

    this.logger.log(`Customer registered: ${name} (${cleanPhone}) for campaign ${resolvedCampaignId}`);

    return {
      success: true,
      message: 'Registration successful! Proceed to spin the wheel.',
      token,
      customer: {
        id: existingCustomer._id,
        name: existingCustomer.name,
        phone: existingCustomer.phone,
        email: existingCustomer.email,
        campaignId: existingCustomer.campaignId,
        hasSpun: existingCustomer.hasSpun,
      },
    };
  }

  /**
   * Find all registered customers for the Admin Panel
   */
  async findAll(filters: { campaignId?: string; search?: string } = {}) {
    const query: any = {};

    if (filters.campaignId && filters.campaignId !== 'all' && Types.ObjectId.isValid(filters.campaignId)) {
      query.campaignId = new Types.ObjectId(filters.campaignId);
    }

    if (filters.search) {
      const s = filters.search.trim();
      const regex = new RegExp(s, 'i');
      query.$or = [{ name: regex }, { phone: regex }, { email: regex }, { wonPrize: regex }, { couponCode: regex }];
    }

    const customers = await this.customerModel
      .find(query)
      .populate('campaignId')
      .populate('spinRecordId')
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    return customers;
  }

  /**
   * Summary stats for Admin Dashboard & Customers page
   */
  async getStats() {
    const totalRegistered = await this.customerModel.countDocuments().exec();
    const totalSpun = await this.customerModel.countDocuments({ hasSpun: true }).exec();
    const pendingSpin = totalRegistered - totalSpun;

    // Registrations today
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const registeredToday = await this.customerModel
      .countDocuments({ createdAt: { $gte: startOfToday } })
      .exec();

    return {
      totalRegistered,
      totalSpun,
      pendingSpin: Math.max(0, pendingSpin),
      registeredToday,
    };
  }

  /**
   * Mark customer as having spun when wheel spin succeeds
   */
  async recordCustomerSpin(
    identifier: { phone?: string; email?: string; customerId?: string },
    campaignId: string,
    spinDetails: { spinRecordId: Types.ObjectId; prize: string; couponCode: string },
  ) {
    const conditions: any[] = [];
    if (identifier.customerId && Types.ObjectId.isValid(identifier.customerId)) {
      conditions.push({ _id: new Types.ObjectId(identifier.customerId) });
    }
    if (identifier.phone) {
      conditions.push({ phone: identifier.phone });
    }
    if (identifier.email) {
      conditions.push({ email: identifier.email.toLowerCase().trim() });
    }

    if (conditions.length === 0) return;

    await this.customerModel.updateMany(
      { $or: conditions },
      {
        $set: {
          hasSpun: true,
          spinRecordId: spinDetails.spinRecordId,
          wonPrize: spinDetails.prize,
          couponCode: spinDetails.couponCode,
        },
      },
    );
  }
}
