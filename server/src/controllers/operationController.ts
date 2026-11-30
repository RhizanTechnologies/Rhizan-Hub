import { Response } from 'express';
import { OperationTopic, IOperationTopic } from '../models/OperationTopic';
import { TimeEntry } from '../models/TimeEntry';
import { AuthRequest } from '../middlewares/auth';

const INITIAL_DEFAULT_TOPICS = [
  {
    title: 'Weekly Team Sync & Standups',
    category: 'MEETING',
    cadence: 'ONGOING',
    description: 'Weekly team kickoff, standups, sprint reviews, and internal team syncs.',
    links: [],
  },
  {
    title: 'Client Discovery & Sales Approach',
    category: 'OUTREACH',
    cadence: 'ONGOING',
    description: 'Client discovery calls, demo walk-throughs, sales pitches, and proposal follow-ups.',
    links: [],
  },
  {
    title: 'Market Research: Furniture House',
    category: 'RESEARCH',
    cadence: 'ACTIVE',
    description: 'Analyzing market opportunities, pricing models, furniture industry catalogs, and client persona.',
    links: [],
  },
  {
    title: 'Candidate Screening & Hiring',
    category: 'HIRING',
    cadence: 'ACTIVE',
    description: 'Reviewing job applications, candidate portfolios, coding tests, and interviews.',
    links: [],
  },
  {
    title: 'Internal Systems & Setup',
    category: 'OPERATIONS',
    cadence: 'ONGOING',
    description: 'Domain and cloud management, tooling subscriptions, and office operations.',
    links: [],
  },
];

export const getOperationTopics = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    let topics = await OperationTopic.find().sort({ cadence: 1, updatedAt: -1 });

    // Seed defaults if brand new
    if (topics.length === 0) {
      await OperationTopic.insertMany(
        INITIAL_DEFAULT_TOPICS.map((t) => ({
          ...t,
          createdBy: req.user?.id,
        }))
      );
      topics = await OperationTopic.find().sort({ cadence: 1, updatedAt: -1 });
    }

    // Aggregate logged time for each topic
    const startOfWeek = new Date();
    const day = startOfWeek.getDay();
    const diffToMonday = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
    startOfWeek.setDate(diffToMonday);
    startOfWeek.setHours(0, 0, 0, 0);

    const timeAgg = await TimeEntry.aggregate([
      { $match: { operationTopic: { $ne: null } } },
      {
        $group: {
          _id: '$operationTopic',
          totalMinutes: { $sum: { $add: [{ $multiply: ['$hours', 60] }, '$minutes'] } },
          totalEntries: { $sum: 1 },
        },
      },
    ]);

    const timeWeekAgg = await TimeEntry.aggregate([
      {
        $match: {
          operationTopic: { $ne: null },
          date: { $gte: startOfWeek },
        },
      },
      {
        $group: {
          _id: '$operationTopic',
          weekMinutes: { $sum: { $add: [{ $multiply: ['$hours', 60] }, '$minutes'] } },
        },
      },
    ]);

    const timeMap = new Map<string, { totalMinutes: number; totalEntries: number; weekMinutes: number }>();

    timeAgg.forEach((item) => {
      const id = item._id.toString();
      timeMap.set(id, {
        totalMinutes: item.totalMinutes || 0,
        totalEntries: item.totalEntries || 0,
        weekMinutes: 0,
      });
    });

    timeWeekAgg.forEach((item) => {
      const id = item._id.toString();
      const existing = timeMap.get(id) || { totalMinutes: 0, totalEntries: 0, weekMinutes: 0 };
      existing.weekMinutes = item.weekMinutes || 0;
      timeMap.set(id, existing);
    });

    const topicsWithTime = topics.map((t) => {
      const tObj = t.toObject();
      const stats = timeMap.get(t._id.toString()) || { totalMinutes: 0, totalEntries: 0, weekMinutes: 0 };
      return {
        ...tObj,
        totalMinutesLogged: stats.totalMinutes,
        totalHoursLogged: Math.round((stats.totalMinutes / 60) * 10) / 10,
        weekMinutesLogged: stats.weekMinutes,
        weekHoursLogged: Math.round((stats.weekMinutes / 60) * 10) / 10,
        totalEntriesCount: stats.totalEntries,
      };
    });

    res.json(topicsWithTime);
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to fetch operations topics', error: error.message });
  }
};

export const createOperationTopic = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { title, category, cadence, description, links } = req.body;

    if (!title || !title.trim()) {
      res.status(400).json({ message: 'Title is required' });
      return;
    }

    const topic = await OperationTopic.create({
      title: title.trim(),
      category: category || 'OPERATIONS',
      cadence: cadence || 'ONGOING',
      description: description ? description.trim() : '',
      links: Array.isArray(links) ? links : [],
      createdBy: req.user?.id,
    });

    res.status(201).json(topic);
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to create operation topic', error: error.message });
  }
};

export const updateOperationTopic = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { title, category, cadence, description, links } = req.body;

    const topic = await OperationTopic.findByIdAndUpdate(
      id,
      {
        ...(title ? { title: title.trim() } : {}),
        ...(category ? { category } : {}),
        ...(cadence ? { cadence } : {}),
        ...(description !== undefined ? { description: description.trim() } : {}),
        ...(Array.isArray(links) ? { links } : {}),
      },
      { new: true }
    );

    if (!topic) {
      res.status(404).json({ message: 'Topic not found' });
      return;
    }

    res.json(topic);
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to update operation topic', error: error.message });
  }
};

export const deleteOperationTopic = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const topic = await OperationTopic.findByIdAndDelete(id);

    if (!topic) {
      res.status(404).json({ message: 'Topic not found' });
      return;
    }

    res.json({ message: 'Operation topic deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to delete operation topic', error: error.message });
  }
};
