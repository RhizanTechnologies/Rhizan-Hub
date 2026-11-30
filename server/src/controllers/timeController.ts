import { Response } from 'express';
import { TimeEntry } from '../models/TimeEntry';
import { User } from '../models/User';
import { Task } from '../models/Task';
import { AuthRequest, isExecutiveOrAdmin } from '../middlewares/auth';

export const getTimeEntries = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { userId, projectId, operationTopic, startDate, endDate, page, limit, pagination } = req.query;
    const filter: any = {};

    // By default, personal tracker only retrieves the authenticated user's entries.
    // If userId === 'ALL', only admins are allowed to retrieve across all users.
    // If a specific userId is requested, allow if caller is ADMIN or requesting their own ID.
    if (userId === 'ALL' && req.user?.role === 'ADMIN') {
      // all users (admin only)
    } else if (userId && userId !== 'ALL' && userId !== 'me') {
      if (req.user?.role === 'ADMIN' || req.user?.id === userId) {
        filter.user = userId;
      } else {
        filter.user = req.user?.id;
      }
    } else {
      filter.user = req.user?.id;
    }

    if (projectId && projectId !== 'ALL') filter.project = projectId;
    if (operationTopic && operationTopic !== 'ALL') filter.operationTopic = operationTopic;

    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate as string);
      if (endDate) filter.date.$lte = new Date(endDate as string);
    }

    const shouldPaginate = page !== undefined || limit !== undefined || pagination === 'true';

    if (shouldPaginate) {
      const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
      const limitNum = Math.max(1, Math.min(200, parseInt(limit as string, 10) || 30));
      const skip = (pageNum - 1) * limitNum;

      const [entries, total] = await Promise.all([
        TimeEntry.find(filter)
          .populate('user', 'name email title avatar')
          .populate('project', 'name clientName projectType isBillable developmentPhase hasDevelopmentPhase')
          .populate('operationTopic', 'title category cadence description')
          .populate('task', 'title')
          .sort({ date: -1, createdAt: -1 })
          .skip(skip)
          .limit(limitNum),
        TimeEntry.countDocuments(filter),
      ]);

      const totalPages = Math.ceil(total / limitNum) || 1;

      res.json({
        entries,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages,
          hasNext: pageNum < totalPages,
          hasPrev: pageNum > 1,
        },
      });
      return;
    }

    const entries = await TimeEntry.find(filter)
      .populate('user', 'name email title avatar')
      .populate('project', 'name clientName projectType isBillable developmentPhase hasDevelopmentPhase')
      .populate('operationTopic', 'title category cadence description')
      .populate('task', 'title')
      .sort({ date: -1, createdAt: -1 });

    res.json(entries);
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to fetch time entries', error: error.message });
  }
};

export const logTime = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      project,
      operationTopic,
      operationCategory,
      task,
      description,
      date,
      startTime,
      endTime,
      hours,
      minutes,
      billable,
      tag,
    } = req.body;

    const totalHours = Number(hours) || 0;
    const totalMinutes = Number(minutes) || 0;

    // If logging an operation topic, time is non-billable by default
    const isTopic = Boolean(operationTopic);
    const resolvedBillable = isTopic ? false : billable !== undefined ? Boolean(billable) : true;

    const entry = await TimeEntry.create({
      user: req.user?.id,
      project: project || undefined,
      operationTopic: operationTopic || undefined,
      operationCategory: operationCategory || undefined,
      task: task || undefined,
      description: description || '',
      date: date ? new Date(date) : new Date(),
      startTime,
      endTime,
      hours: totalHours,
      minutes: totalMinutes,
      billable: resolvedBillable,
      tag: tag || (isTopic ? 'Operations' : 'Development'),
    });

    if (task) {
      const addedHours = Math.round((totalHours + totalMinutes / 60) * 10) / 10;
      await Task.findByIdAndUpdate(task, {
        $inc: { actualHours: addedHours },
      });
    }

    const populated = await TimeEntry.findById(entry._id)
      .populate('user', 'name email title avatar')
      .populate('project', 'name clientName projectType isBillable developmentPhase hasDevelopmentPhase')
      .populate('operationTopic', 'title category cadence description')
      .populate('task', 'title');

    res.status(201).json(populated);
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to log time', error: error.message });
  }
};

export const updateTimeEntry = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const {
      project,
      operationTopic,
      operationCategory,
      task,
      description,
      date,
      startTime,
      endTime,
      hours,
      minutes,
      billable,
      tag,
    } = req.body;

    const existing = await TimeEntry.findById(id);
    if (!existing) {
      res.status(404).json({ message: 'Time entry not found' });
      return;
    }

    const callerId = req.user?.id;
    const isOwner = existing.user.toString() === callerId;
    const isAdmin = isExecutiveOrAdmin(req.user?.role);
    if (!isOwner && !isAdmin) {
      res.status(403).json({ message: 'You are only authorized to edit your own time entries.' });
      return;
    }

    const isTopic = operationTopic !== undefined ? Boolean(operationTopic) : Boolean(existing.operationTopic);
    const resolvedBillable = isTopic ? false : billable !== undefined ? Boolean(billable) : existing.billable;

    const updated = await TimeEntry.findByIdAndUpdate(
      id,
      {
        project: project || undefined,
        operationTopic: operationTopic !== undefined ? operationTopic || null : undefined,
        operationCategory: operationCategory !== undefined ? operationCategory || null : undefined,
        task: task || undefined,
        description,
        date: date ? new Date(date) : undefined,
        startTime,
        endTime,
        hours: Number(hours) || 0,
        minutes: Number(minutes) || 0,
        billable: resolvedBillable,
        tag,
      },
      { new: true }
    )
      .populate('user', 'name email title avatar')
      .populate('project', 'name clientName projectType isBillable developmentPhase hasDevelopmentPhase')
      .populate('operationTopic', 'title category cadence description')
      .populate('task', 'title');

    res.json(updated);
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to update time entry', error: error.message });
  }
};

export const deleteTimeEntry = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const existing = await TimeEntry.findById(id);

    if (!existing) {
      res.status(404).json({ message: 'Time entry not found' });
      return;
    }

    const callerId = req.user?.id;
    const isOwner = existing.user.toString() === callerId;
    const isAdmin = isExecutiveOrAdmin(req.user?.role);
    if (!isOwner && !isAdmin) {
      res.status(403).json({ message: 'You are only authorized to delete your own time entries.' });
      return;
    }

    await TimeEntry.findByIdAndDelete(id);

    res.json({ message: 'Time entry deleted successfully', id });
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to delete time entry', error: error.message });
  }
};

export const getWeeklySummary = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query;

    let startOfWeek: Date;
    let endOfWeek: Date;

    if (startDate && endDate) {
      startOfWeek = new Date(startDate as string);
      startOfWeek.setHours(0, 0, 0, 0);
      endOfWeek = new Date(endDate as string);
      endOfWeek.setHours(23, 59, 59, 999);
    } else {
      // Current week start (Monday) and end (Sunday)
      const now = new Date();
      const day = now.getDay();
      const diffToMonday = now.getDate() - day + (day === 0 ? -6 : 1);
      startOfWeek = new Date(now.getFullYear(), now.getMonth(), diffToMonday, 0, 0, 0, 0);

      endOfWeek = new Date(startOfWeek);
      endOfWeek.setDate(startOfWeek.getDate() + 6);
      endOfWeek.setHours(23, 59, 59, 999);
    }

    const users = await User.find().select('name email title weeklyCapacityHours avatar');
    const weeklyEntries = await TimeEntry.find({
      date: { $gte: startOfWeek, $lte: endOfWeek },
    })
      .populate('project', 'name clientName')
      .populate('task', 'title')
      .sort({ date: 1, startTime: 1, createdAt: 1 });

    const summary = users.map((user) => {
      const userEntries = weeklyEntries.filter(
        (e) => e.user.toString() === user._id.toString()
      );
      const totalMinutes = userEntries.reduce(
        (sum, entry) => sum + (entry.hours * 60 + entry.minutes),
        0
      );
      const totalHours = Math.round((totalMinutes / 60) * 10) / 10;

      // Group by project
      const projectMap: { [key: string]: number } = {};
      userEntries.forEach((entry: any) => {
        const pName = entry.project?.name || 'Other';
        const mins = entry.hours * 60 + entry.minutes;
        projectMap[pName] = (projectMap[pName] || 0) + mins;
      });

      const projectBreakdown = Object.entries(projectMap).map(([name, mins]) => ({
        projectName: name,
        hours: Math.round((mins / 60) * 10) / 10,
      }));

      return {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          title: user.title,
          capacity: user.weeklyCapacityHours === 40 ? 48 : (user.weeklyCapacityHours || 48),
        },
        totalHours,
        projectBreakdown,
        entries: userEntries,
      };
    });

    res.json(summary);
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to generate weekly summary', error: error.message });
  }
};
