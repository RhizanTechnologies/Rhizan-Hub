import mongoose, { Document, Schema, Types } from 'mongoose';

export interface ITimeEntry extends Document {
  user: Types.ObjectId;
  project?: Types.ObjectId;
  operationTopic?: Types.ObjectId;
  operationCategory?: string;
  task?: Types.ObjectId;
  description: string;
  date: Date;
  startTime?: string;
  endTime?: string;
  hours: number;
  minutes: number;
  billable: boolean;
  tag?: string;
  createdAt: Date;
  updatedAt: Date;
}

const TimeEntrySchema = new Schema<ITimeEntry>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    project: { type: Schema.Types.ObjectId, ref: 'Project', required: false },
    operationTopic: { type: Schema.Types.ObjectId, ref: 'OperationTopic', required: false },
    operationCategory: {
      type: String,
      enum: ['MEETING', 'RESEARCH', 'OUTREACH', 'HIRING', 'OPERATIONS', 'OTHER'],
      required: false,
    },
    task: { type: Schema.Types.ObjectId, ref: 'Task' },
    description: { type: String, default: '' },
    date: { type: Date, default: Date.now },
    startTime: { type: String },
    endTime: { type: String },
    hours: { type: Number, default: 0, min: 0 },
    minutes: { type: Number, default: 0, min: 0, max: 59 },
    billable: { type: Boolean, default: true },
    tag: { type: String, default: 'Development' },
  },
  { timestamps: true }
);

TimeEntrySchema.index({ user: 1, date: -1 });
TimeEntrySchema.index({ project: 1 });
TimeEntrySchema.index({ operationTopic: 1 });

export const TimeEntry = mongoose.model<ITimeEntry>('TimeEntry', TimeEntrySchema);
