import mongoose, { Document, Schema, Types } from 'mongoose';

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface ISubtask {
  _id?: Types.ObjectId;
  title: string;
  completed: boolean;
}

export interface IComment {
  _id?: Types.ObjectId;
  author: Types.ObjectId;
  text: string;
  createdAt: Date;
}

export interface ITask extends Document {
  title: string;
  description: string;
  assignedTo?: Types.ObjectId;
  project?: Types.ObjectId;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate?: Date;
  createdBy?: Types.ObjectId;
  subtasks: ISubtask[];
  comments: IComment[];
  estimatedHours?: number;
  actualHours?: number;
  createdAt: Date;
  updatedAt: Date;
}

const SubtaskSchema = new Schema<ISubtask>(
  {
    title: { type: String, required: true, trim: true },
    completed: { type: Boolean, default: false },
  },
  { _id: true, timestamps: false }
);

const CommentSchema = new Schema<IComment>(
  {
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const TaskSchema = new Schema<ITask>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    project: { type: Schema.Types.ObjectId, ref: 'Project' },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT', null],
    },
    status: {
      type: String,
      enum: ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'],
      default: 'TODO',
    },
    dueDate: { type: Date },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    subtasks: [SubtaskSchema],
    comments: [CommentSchema],
    estimatedHours: { type: Number, default: 0 },
    actualHours: { type: Number, default: 0 },
  },
  { timestamps: true }
);

TaskSchema.pre('save', async function (next) {
  if (this.project) {
    try {
      const proj = await mongoose.model('Project').findById(this.project).select('developmentPhase hasDevelopmentPhase');
      if (proj && (proj.developmentPhase === 'NON_DEVELOPMENT' || proj.hasDevelopmentPhase === false)) {
        this.priority = undefined as any;
        this.dueDate = undefined;
        this.estimatedHours = 0;
      }
    } catch {
      // pass
    }
  }
  next();
});

TaskSchema.index({ assignedTo: 1, status: 1 });
TaskSchema.index({ project: 1 });
TaskSchema.index({ dueDate: 1 });

export const Task = mongoose.model<ITask>('Task', TaskSchema);
