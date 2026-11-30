import { Router } from 'express';
import {
  getOperationTopics,
  createOperationTopic,
  updateOperationTopic,
  deleteOperationTopic,
} from '../controllers/operationController';
import { authenticateToken } from '../middlewares/auth';

const router = Router();

router.use(authenticateToken);

router.get('/', getOperationTopics);
router.post('/', createOperationTopic);
router.put('/:id', updateOperationTopic);
router.delete('/:id', deleteOperationTopic);

export default router;
