import mongoose, { Document, Schema } from 'mongoose';

export const OUTREACH_STATUSES = [
  'Pending',
  'Answered',
  'No Answer',
  'Callback',
  'Interested',
  'Not Interested',
  'Converted',
] as const;

export type OutreachStatus = (typeof OUTREACH_STATUSES)[number];

export interface IPhoneOutreach extends Document {
  businessName: string;
  phoneNumbers: string[];
  location?: string;
  niche?: string;
  note?: string;
  status: OutreachStatus;
  registeredBy: mongoose.Types.ObjectId;
  lastUpdatedBy?: mongoose.Types.ObjectId;
  calledAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const PhoneOutreachSchema = new Schema<IPhoneOutreach>(
  {
    businessName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    phoneNumbers: {
      type: [String],
      required: true,
      validate: {
        validator: (arr: string[]) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one phone number is required',
      },
      index: { unique: true },
    },
    location: {
      type: String,
      default: '',
      trim: true,
    },
    niche: {
      type: String,
      default: '',
      trim: true,
    },
    note: {
      type: String,
      default: '',
      trim: true,
    },
    status: {
      type: String,
      enum: OUTREACH_STATUSES,
      default: 'Pending',
    },
    registeredBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    lastUpdatedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    calledAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

export const PhoneOutreach = mongoose.model<IPhoneOutreach>(
  'PhoneOutreach',
  PhoneOutreachSchema
);
