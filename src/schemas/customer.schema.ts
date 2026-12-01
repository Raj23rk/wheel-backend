import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';

export type CustomerDocument = Customer & Document;

@Schema({ timestamps: true })
export class Customer {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, trim: true, index: true })
  phone: string;

  @Prop({ required: false, default: '', trim: true, lowercase: true, index: true })
  email?: string;

  @Prop({ type: Types.ObjectId, ref: 'Campaign', required: false })
  campaignId?: Types.ObjectId;

  @Prop({ default: false })
  hasSpun: boolean;

  @Prop({ type: Types.ObjectId, ref: 'SpinRecord', required: false })
  spinRecordId?: Types.ObjectId;

  @Prop({ required: false, default: '' })
  wonPrize?: string;

  @Prop({ required: false, default: '' })
  couponCode?: string;
}

export const CustomerSchema = SchemaFactory.createForClass(Customer);
CustomerSchema.index({ phone: 1, campaignId: 1 });
CustomerSchema.index({ email: 1, campaignId: 1 });
