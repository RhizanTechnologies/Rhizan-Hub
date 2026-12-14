import { Router } from 'express';
import {
  getPhoneOutreaches,
  checkPhoneOrName,
  createPhoneOutreach,
  updatePhoneOutreach,
  addPhoneNumberToOutreach,
  deletePhoneOutreach,
  getWeeklyReport,
} from '../controllers/phoneOutreachController';
import { authenticateToken } from '../middlewares/auth';

const router = Router();

router.use(authenticateToken);

router.get('/', getPhoneOutreaches);
router.get('/check', checkPhoneOrName);
router.get('/weekly-report', getWeeklyReport);
router.post('/', createPhoneOutreach);
router.put('/:id', updatePhoneOutreach);
router.patch('/:id/add-number', addPhoneNumberToOutreach);
router.delete('/:id', deletePhoneOutreach);

export default router;
