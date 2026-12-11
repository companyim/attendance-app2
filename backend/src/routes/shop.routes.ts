import { Router } from 'express';
import * as shopController from '../controllers/shop.controller';
import * as noticesController from '../controllers/notices.controller';
import { requireAdmin } from '../middleware/auth.middleware';
import { requireStudent } from '../middleware/studentAuth.middleware';

const router = Router();

router.get('/status', shopController.getShopStatus);
router.get('/notices', noticesController.getPublishedNotices);
router.get('/notices/admin', requireAdmin, noticesController.getAdminNotices);
router.post('/notices', requireAdmin, noticesController.createNotice);
router.put('/notices/:id', requireAdmin, noticesController.updateNotice);
router.delete('/notices/:id', requireAdmin, noticesController.deleteNotice);

router.get('/products', shopController.getProducts);
router.get('/products/categories', shopController.getCategories);
router.get('/products/:id', shopController.getProduct);

router.post('/orders', requireStudent, shopController.createOrder);
router.get('/orders/my', requireStudent, shopController.getMyOrders);
router.put('/orders/:id/cancel', requireStudent, shopController.cancelMyOrder);

router.put('/status', requireAdmin, shopController.updateShopStatus);
router.post('/products', requireAdmin, shopController.createProduct);
router.put('/products/:id', requireAdmin, shopController.updateProduct);
router.delete('/products/:id', requireAdmin, shopController.deleteProduct);
router.get('/orders', requireAdmin, shopController.getAllOrders);
router.get('/orders/export-excel', requireAdmin, shopController.exportOrdersExcel);
router.put('/orders/:id/approve', requireAdmin, shopController.approveOrder);
router.put('/orders/:id/reject', requireAdmin, shopController.rejectOrder);
router.put('/orders/:id/items/:itemId/approve', requireAdmin, shopController.approveOrderItem);
router.put('/orders/:id/items/:itemId/reject', requireAdmin, shopController.rejectOrderItem);
router.put('/orders/:id/items/:itemId/cancel', requireAdmin, shopController.cancelOrderItem);
router.put('/orders/:id/cancel-admin', requireAdmin, shopController.cancelOrderByAdmin);

export default router;
