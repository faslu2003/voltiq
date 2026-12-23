const express = require('express');
const router = express.Router();

const adminController = require('../controllers/adminController');

const authMiddleware = require('../middlewares/authMiddleware');

const upload = require('../config/multer');



router.get('/signin', adminController.getSignin);
router.post('/signin', adminController.postSignin);


router.use(authMiddleware.authenticateAdmin);


router.get('/customers', adminController.getCustomers);
router.patch('/customers/status/:id', adminController.updateCustomerStatus);


router.get('/categories', adminController.getCategories);
router.post('/categories', upload.single("image"), adminController.postCategory);
router.post('/categories/edit', upload.single("image"), adminController.editCategory);
router.patch('/categories/toggle-status', adminController.toggleCategoryStatus);


router.get('/products', adminController.getProducts);
router.post('/products', upload.any(), adminController.postProducts);
router.patch('/products/variant/toggle-status', adminController.toggleVariantStatus);
router.patch('/products/edit', upload.any(), adminController.editProduct);
router.delete('/products/delete', adminController.deleteProduct);


router.get('/brands', adminController.getBrands);
router.post('/brands', upload.single("logo"), adminController.createBrand);
router.patch('/brands/toggle-status', adminController.toggleBrandStatus);
router.patch('/brands/:brandId', upload.single("logo"), adminController.editBrand);
router.delete('/brands/:brandId', adminController.deleteBrand);


router.get('/orders', adminController.getOrders);
router.get('/orders/details/:orderId', adminController.getOrderDetails);
router.patch('/orders/update-status', adminController.updateOrderStatus);
router.get('/orders/:orderId/invoice', adminController.downloadInvoice);

router.get('/returns', adminController.getReturns);
router.get('/returns/:itemId', adminController.getReturnItem);
router.patch('/returns/update-status', adminController.updateReturnStatus);

router.patch('/refund/update-status', adminController.updateRefundStatus);

router.get('/offers', adminController.getOffers);
router.get('/offers/products/search', adminController.searchOfferProducts);
router.post('/offers', adminController.createOffer);
router.patch('/offers/toggle-status', adminController.toggleOfferStatus);
router.patch('/offers/:offerId', adminController.editOffer);
router.delete('/offers/:offerId', adminController.deleteOffer);

router.get('/coupons', adminController.getCoupons);
router.post('/coupons', adminController.createCoupon);
router.patch('/coupons/toggle-status', adminController.toggleCouponStatus);
router.patch('/coupons/:couponId', adminController.editCoupon);
router.delete('/coupons/:couponId', adminController.deleteCoupon);

router.get('/brands', adminController.getBrands);

router.get('/sales-report', adminController.getSalesReport);
router.get('/sales-report/download/pdf', adminController.downloadSalesReportPDF);
router.get('/sales-report/download/excel', adminController.downloadSalesReportExcel);

router.get('/dashboard', adminController.getDashboard);



router.post('/logout', adminController.logout);



module.exports = router;