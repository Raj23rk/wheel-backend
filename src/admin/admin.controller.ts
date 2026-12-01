import { Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import { SpinService } from '../spin/spin.service';
import { CustomerService } from '../customer/customer.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('api/admin')
@UseGuards(JwtAuthGuard)
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly spinService: SpinService,
    private readonly customerService: CustomerService,
  ) {}

  @Get('spins')
  getSpins(
    @Query('campaignId') campaignId?: string,
    @Query('customerPhone') customerPhone?: string,
    @Query('customerEmail') customerEmail?: string,
  ) {
    return this.spinService.findAllSpins({ campaignId, customerPhone, customerEmail });
  }

  @Get('customers')
  getCustomers(
    @Query('campaignId') campaignId?: string,
    @Query('search') search?: string,
  ) {
    return this.customerService.findAll({ campaignId, search });
  }

  @Get('customers/stats')
  getCustomerStats() {
    return this.customerService.getStats();
  }

  @Get('analytics')
  getAnalytics() {
    return this.spinService.getAnalytics();
  }

  @Get('admins')
  getAdmins() {
    return this.adminService.findAllAdmins();
  }

  @Get('sync-offers')
  syncOffersGet() {
    return this.adminService.syncOffersAndWheel(true);
  }

  @Post('sync-offers')
  syncOffersPost() {
    return this.adminService.syncOffersAndWheel(true);
  }
}
