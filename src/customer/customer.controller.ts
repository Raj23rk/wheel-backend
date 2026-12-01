import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CustomerService } from './customer.service';
import { RegisterCustomerDto } from './dto/register-customer.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('api/customer')
export class CustomerController {
  constructor(private readonly customerService: CustomerService) {}

  /**
   * Public: Direct Customer Registration without OTP
   * Accepts Name, Phone, and optional Email.
   * Returns JWT token for instant spinning.
   */
  @Post('register')
  async register(@Body() dto: RegisterCustomerDto) {
    return this.customerService.register(dto);
  }

  /**
   * Admin: Get all registered customers with optional search & campaign filter
   */
  @Get('admin/list')
  @UseGuards(JwtAuthGuard)
  async getCustomers(
    @Query('campaignId') campaignId?: string,
    @Query('search') search?: string,
  ) {
    return this.customerService.findAll({ campaignId, search });
  }

  /**
   * Admin: Get registration metrics
   */
  @Get('admin/stats')
  @UseGuards(JwtAuthGuard)
  async getStats() {
    return this.customerService.getStats();
  }
}
