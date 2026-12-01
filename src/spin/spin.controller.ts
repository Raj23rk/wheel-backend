import { Controller, Post, Param, Body, UseGuards, Request } from '@nestjs/common';
import { SpinService } from './spin.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('api/spin')
export class SpinController {
  constructor(private readonly spinService: SpinService) {}

  /**
   * Public direct spin endpoint (no OTP required)
   * Accepts customer contact details: name, phone, email
   */
  @Post('public/:campaignId')
  async publicSpin(
    @Param('campaignId') campaignId: string,
    @Body() body: { name?: string; phone?: string; email?: string; customerName?: string },
  ) {
    return this.spinService.spin(campaignId, {
      name: body.name || body.customerName,
      phone: body.phone,
      email: body.email,
    });
  }

  /**
   * Spin endpoint - supports both JWT auth (if authenticated) and direct body payload
   */
  @Post('campaign/:campaignId')
  async spin(
    @Param('campaignId') campaignId: string,
    @Body() body: { name?: string; phone?: string; email?: string; customerName?: string },
    @Request() req: any,
  ) {
    const customerName = body?.name || body?.customerName || req.user?.name;
    const customerEmail = body?.email || req.user?.email;
    const customerPhone = body?.phone || req.user?.phone;
    const customerId = req.user?.sub;
    return this.spinService.spin(campaignId, {
      name: customerName,
      email: customerEmail,
      phone: customerPhone,
      customerId,
    });
  }
}
