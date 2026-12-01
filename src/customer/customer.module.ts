import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CustomerController } from './customer.controller';
import { CustomerService } from './customer.service';
import { Customer, CustomerSchema } from '../schemas/customer.schema';
import { Campaign, CampaignSchema } from '../schemas/campaign.schema';
import { SpinRecord, SpinRecordSchema } from '../schemas/spin-record.schema';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Customer.name, schema: CustomerSchema },
      { name: Campaign.name, schema: CampaignSchema },
      { name: SpinRecord.name, schema: SpinRecordSchema },
    ]),
    AuthModule,
  ],
  controllers: [CustomerController],
  providers: [CustomerService],
  exports: [CustomerService],
})
export class CustomerModule {}
