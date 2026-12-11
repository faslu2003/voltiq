const Offer = require('../src/models/Offer');



function calculateDiscount(price, offer) {

    if (!offer) {
        return 0;
    }

    const { discountValue, maximumDiscount } = offer;

    const discountAmount = (price * discountValue) / 100;

    return Math.floor(Math.min(discountAmount, maximumDiscount ?? Infinity));
}


async function getApplicableOffers(productId, categoryId) {

    const now = new Date();

    const [productOffer, categoryOffer] = await Promise.all([
        Offer.findOne({
            offerType: "product",
            productIds: productId,
            isActive: true,
            startDate: { $lte: now },
            endDate: { $gt: now }
        }),
        Offer.findOne({
            offerType: "category",
            categoryIds: categoryId,
            isActive: true,
            startDate: { $lte: now },
            endDate: { $gt: now }
        })
    ]);

    return {
        productOffer,
        categoryOffer
    };
}


function getBestOffer(price, productOffer, categoryOffer) {

    const productDiscount = calculateDiscount(price, productOffer);
    const categoryDiscount = calculateDiscount(price, categoryOffer);

    if (productDiscount === 0 && categoryDiscount === 0) {
        return {
            bestOffer: null,
            discountAmount: 0,
            finalPrice: price
        };
    }

    if (categoryDiscount > productDiscount) {

        const finalPrice = price - categoryDiscount;

        return {
            bestOffer: categoryOffer,
            discountAmount: categoryDiscount,
            finalPrice
        };
    }
    else {

        const finalPrice = price - productDiscount;

        return {
            bestOffer: productOffer,
            discountAmount: productDiscount,
            finalPrice
        };
    }
}


async function getBulkApplicableOffers(productIds, categoryIds) {

    const now = new Date();

    const [productOffers, categoryOffers] = await Promise.all([
        Offer.find({
            offerType: "product",
            productIds: { $in: productIds },
            isActive: true,
            startDate: { $lte: now },
            endDate: { $gt: now }
        }),
        Offer.find({
            offerType: "category",
            categoryIds: { $in: categoryIds },
            isActive: true,
            startDate: { $lte: now },
            endDate: { $gt: now }
        })
    ]);

    const productOfferMap = new Map();
    const categoryOfferMap = new Map();

    for (const offer of productOffers) {

        for (const productId of offer.productIds) {

            productOfferMap.set(productId.toString(), offer);
        }
    }

    for (const offer of categoryOffers) {

        for (const categoryId of offer.categoryIds) {

            categoryOfferMap.set(categoryId.toString(), offer);
        }
    }

    return {
        productOfferMap,
        categoryOfferMap
    };
}



module.exports = {
    calculateDiscount,
    getApplicableOffers,
    getBestOffer,
    getBulkApplicableOffers
};