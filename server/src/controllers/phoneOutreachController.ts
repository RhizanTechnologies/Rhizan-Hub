import { Request, Response } from 'express';
import { PhoneOutreach, OUTREACH_STATUSES } from '../models/PhoneOutreach';

interface AuthRequest extends Request {
  user?: {
    _id: string;
    name?: string;
    email?: string;
    role?: string;
  };
}

const normalizePhone = (raw: string): string => {
  return String(raw || '').replace(/\D/g, '');
};

const escapeRegex = (str: string): string => {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

const emptyStatusCounts = (): Record<string, number> => {
  const counts: Record<string, number> = { total: 0 };
  for (const s of OUTREACH_STATUSES) {
    counts[s] = 0;
  }
  return counts;
};

export const getPhoneOutreaches = async (req: AuthRequest, res: Response) => {
  try {
    const { search, status, niche, registeredBy } = req.query as Record<string, string>;
    const filter: Record<string, any> = {};

    if (status && status !== 'ALL') {
      filter.status = status;
    }
    if (niche && niche !== 'ALL') {
      filter.niche = { $regex: escapeRegex(niche), $options: 'i' };
    }
    if (registeredBy && registeredBy !== 'ALL') {
      filter.registeredBy = registeredBy;
    }
    if (search && search.trim()) {
      const q = search.trim();
      const digits = normalizePhone(q);
      const orConditions: any[] = [
        { businessName: { $regex: escapeRegex(q), $options: 'i' } },
      ];
      if (digits.length > 0) {
        orConditions.push({ phoneNumbers: { $regex: digits } });
      }
      filter.$or = orConditions;
    }

    const items = await PhoneOutreach.find(filter)
      .populate('registeredBy', 'name email avatar')
      .populate('lastUpdatedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json(items);
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to fetch phone outreach records', error: error.message });
  }
};

export const checkPhoneOrName = async (req: AuthRequest, res: Response) => {
  try {
    const { phone, name, excludeId } = req.query as Record<string, string>;

    let phoneMatch: any = null;
    let nameMatches: any[] = [];

    if (phone && phone.trim()) {
      const normalized = normalizePhone(phone);
      if (normalized.length > 0) {
        const query: Record<string, any> = { phoneNumbers: normalized };
        if (excludeId) {
          query._id = { $ne: excludeId };
        }
        phoneMatch = await PhoneOutreach.findOne(query)
          .populate('registeredBy', 'name email')
          .lean();
      }
    }

    if (name && name.trim().length >= 2) {
      const query: Record<string, any> = {
        businessName: { $regex: escapeRegex(name.trim()), $options: 'i' },
      };
      if (excludeId) {
        query._id = { $ne: excludeId };
      }
      nameMatches = await PhoneOutreach.find(query)
        .populate('registeredBy', 'name email')
        .limit(5)
        .lean();
    }

    res.json({ phoneMatch, nameMatches });
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to check duplicates', error: error.message });
  }
};

export const createPhoneOutreach = async (req: AuthRequest, res: Response) => {
  try {
    const { businessName, phoneNumbers, location, niche, note, status } = req.body;

    if (!businessName || !businessName.trim()) {
      return res.status(400).json({ message: 'Business name is required' });
    }

    const rawNumbers: string[] = Array.isArray(phoneNumbers) ? phoneNumbers : [];
    const normalizedNumbers = Array.from(
      new Set(rawNumbers.map(normalizePhone).filter((n) => n.length >= 5))
    );

    if (normalizedNumbers.length === 0) {
      return res.status(400).json({ message: 'At least one valid phone number is required' });
    }

    const existing = await PhoneOutreach.findOne({
      phoneNumbers: { $in: normalizedNumbers },
    }).populate('registeredBy', 'name email');

    if (existing) {
      const conflictingNumber = existing.phoneNumbers.find((n) =>
        normalizedNumbers.includes(n)
      );
      return res.status(409).json({
        message: `Phone number ${conflictingNumber} is already registered under "${existing.businessName}"`,
        existing,
        conflictingNumber,
      });
    }

    const validStatus = OUTREACH_STATUSES.includes(status) ? status : 'Pending';

    const doc = await PhoneOutreach.create({
      businessName: businessName.trim(),
      phoneNumbers: normalizedNumbers,
      location: (location || '').trim(),
      niche: (niche || '').trim(),
      note: (note || '').trim(),
      status: validStatus,
      registeredBy: req.user!._id,
      lastUpdatedBy: req.user!._id,
      calledAt: validStatus !== 'Pending' ? new Date() : undefined,
    });

    const populated = await PhoneOutreach.findById(doc._id)
      .populate('registeredBy', 'name email avatar')
      .populate('lastUpdatedBy', 'name email');

    res.status(201).json(populated);
  } catch (error: any) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'One of the phone numbers is already registered' });
    }
    res.status(500).json({ message: 'Failed to create phone outreach record', error: error.message });
  }
};

export const updatePhoneOutreach = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { businessName, phoneNumbers, location, niche, note, status } = req.body;

    const existingDoc = await PhoneOutreach.findById(id);
    if (!existingDoc) {
      return res.status(404).json({ message: 'Record not found' });
    }

    if (phoneNumbers !== undefined) {
      const rawNumbers: string[] = Array.isArray(phoneNumbers) ? phoneNumbers : [];
      const normalizedNumbers = Array.from(
        new Set(rawNumbers.map(normalizePhone).filter((n) => n.length >= 5))
      );

      if (normalizedNumbers.length === 0) {
        return res.status(400).json({ message: 'At least one valid phone number is required' });
      }

      const conflict = await PhoneOutreach.findOne({
        _id: { $ne: id },
        phoneNumbers: { $in: normalizedNumbers },
      }).populate('registeredBy', 'name email');

      if (conflict) {
        const conflictingNumber = conflict.phoneNumbers.find((n) =>
          normalizedNumbers.includes(n)
        );
        return res.status(409).json({
          message: `Phone number ${conflictingNumber} is already registered under "${conflict.businessName}"`,
          existing: conflict,
          conflictingNumber,
        });
      }

      existingDoc.phoneNumbers = normalizedNumbers;
    }

    if (businessName !== undefined && businessName.trim()) {
      existingDoc.businessName = businessName.trim();
    }
    if (location !== undefined) existingDoc.location = location.trim();
    if (niche !== undefined) existingDoc.niche = niche.trim();
    if (note !== undefined) existingDoc.note = note.trim();

    if (status !== undefined && OUTREACH_STATUSES.includes(status)) {
      if (status !== 'Pending' && existingDoc.status !== status) {
        existingDoc.calledAt = new Date();
      }
      existingDoc.status = status;
    }

    existingDoc.lastUpdatedBy = req.user!._id as any;
    await existingDoc.save();

    const populated = await PhoneOutreach.findById(existingDoc._id)
      .populate('registeredBy', 'name email avatar')
      .populate('lastUpdatedBy', 'name email');

    res.json(populated);
  } catch (error: any) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'Phone number already exists' });
    }
    res.status(500).json({ message: 'Failed to update record', error: error.message });
  }
};

export const addPhoneNumberToOutreach = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { phoneNumber } = req.body;

    const normalized = normalizePhone(phoneNumber);
    if (normalized.length < 5) {
      return res.status(400).json({ message: 'Valid phone number is required' });
    }

    const conflict = await PhoneOutreach.findOne({
      phoneNumbers: normalized,
    }).populate('registeredBy', 'name email');

    if (conflict) {
      return res.status(409).json({
        message: `Phone number ${normalized} is already registered under "${conflict.businessName}"`,
        existing: conflict,
      });
    }

    const doc = await PhoneOutreach.findById(id);
    if (!doc) {
      return res.status(404).json({ message: 'Record not found' });
    }

    doc.phoneNumbers.push(normalized);
    doc.lastUpdatedBy = req.user!._id as any;
    await doc.save();

    const populated = await PhoneOutreach.findById(doc._id)
      .populate('registeredBy', 'name email avatar')
      .populate('lastUpdatedBy', 'name email');

    res.json(populated);
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to add phone number', error: error.message });
  }
};

export const deletePhoneOutreach = async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const deleted = await PhoneOutreach.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: 'Record not found' });
    }
    res.json({ message: 'Deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to delete record', error: error.message });
  }
};

export const getWeeklyReport = async (req: AuthRequest, res: Response) => {
  try {
    const { weekStart } = req.query as { weekStart?: string };

    let startDate: Date;
    if (weekStart) {
      startDate = new Date(`${weekStart}T00:00:00.000Z`);
    } else {
      // Default to Monday of the current week
      const now = new Date();
      const day = now.getUTCDay();
      const diff = day === 0 ? -6 : 1 - day;
      startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diff));
    }

    const endDate = new Date(startDate);
    endDate.setUTCDate(startDate.getUTCDate() + 7);

    const days: string[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startDate);
      d.setUTCDate(startDate.getUTCDate() + i);
      days.push(d.toISOString().slice(0, 10));
    }

    const records = await PhoneOutreach.find({
      $or: [
        { calledAt: { $gte: startDate, $lt: endDate } },
        { calledAt: { $exists: false }, createdAt: { $gte: startDate, $lt: endDate } },
      ],
    })
      .populate('registeredBy', 'name email avatar')
      .lean();

    const teammateMap = new Map<
      string,
      {
        user: { _id: string; name: string; email?: string };
        totals: Record<string, number>;
        daily: Record<string, Record<string, number>>;
      }
    >();

    for (const rec of records) {
      const userObj: any = rec.registeredBy || { _id: 'unknown', name: 'Unknown' };
      const uid = String(userObj._id);

      if (!teammateMap.has(uid)) {
        const dailyInit: Record<string, Record<string, number>> = {};
        for (const day of days) {
          dailyInit[day] = emptyStatusCounts();
        }
        teammateMap.set(uid, {
          user: { _id: uid, name: userObj.name || 'Unknown', email: userObj.email },
          totals: emptyStatusCounts(),
          daily: dailyInit,
        });
      }

      const entry = teammateMap.get(uid)!;
      const dateRef = rec.calledAt ? new Date(rec.calledAt) : new Date(rec.createdAt);
      const dayKey = dateRef.toISOString().slice(0, 10);
      const status = rec.status || 'Pending';

      entry.totals.total += 1;
      entry.totals[status] = (entry.totals[status] || 0) + 1;

      if (entry.daily[dayKey]) {
        entry.daily[dayKey].total += 1;
        entry.daily[dayKey][status] = (entry.daily[dayKey][status] || 0) + 1;
      }
    }

    const teammates = Array.from(teammateMap.values()).sort(
      (a, b) => b.totals.total - a.totals.total
    );

    res.json({
      weekStart: days[0],
      weekEnd: days[6],
      days,
      teammates,
    });
  } catch (error: any) {
    res.status(500).json({ message: 'Failed to generate weekly report', error: error.message });
  }
};
