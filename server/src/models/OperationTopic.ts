import mongoose, { Document, Schema, Types } from 'mongoose';

export type OperationCategory = 'MEETING' | 'RESEARCH' | 'OUTREACH' | 'HIRING' | 'OPERATIONS' | 'OTHER';
export type OperationCadence = 'ONGOING' | 'ACTIVE' | 'ARCHIVED';

export interface IOperationTopic extends Document {
  title: string;
  category: OperationCategory;
  cadence: OperationCadence;
  description: string;
  links: { title: string; url: string }[];
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const OperationTopicSchema = new Schema<IOperationTopic>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ['MEETING', 'RESEARCH', 'OUTREACH', 'HIRING', 'OPERATIONS', 'OTHER'],
      default: 'OPERATIONS',
      required: true,
    },
    cadence: {
      type: String,
      enum: ['ONGOING', 'ACTIVE', 'ARCHIVED'],
      default: 'ONGOING',
      required: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    links: [
      {
        title: { type: String, required: true },
        url: { type: String, required: true },
      },
    ],
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

OperationTopicSchema.index({ category: 1, cadence: 1 });
OperationTopicSchema.index({ createdAt: -1 });

export const OperationTopic = mongoose.model<IOperationTopic>('OperationTopic', OperationTopicSchema);
