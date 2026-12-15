import { captureShot, expect, fulfillJson, fulfillProblem, test } from '../support/fixtures';
import {
  buildPageResponse,
  buildSellerItemDetail,
  MOCK_BUYER_SALES,
  MOCK_LISTING_DETAIL_PICKUP_ONLY,
  MOCK_SELLER_ITEMS,
} from '../support/mock-payloads';

test.describe('Consignment Marketplace & Listing Detail (SCR-10, SCR-11)', () => {
  test('SCR-10-CATALOG & SCR-11-BASE: Live catalog browsing, filtering, empty search, catalog error, and listing detail', async ({
    page,
  }, testInfo) => {
    await page.goto('/marketplace');
    await expect(page.getByTestId('marketplace.screen')).toBeVisible();
    await expect(page.getByTestId('marketplace.loading')).toBeHidden({ timeout: 15_000 });
    await expect(page.getByTestId('marketplace.filter.panel')).toBeHidden();
    await captureShot(page, testInfo, 'SCR-10-CATALOG-BASE');

    await page.getByTestId('marketplace.filter.toggle').click();
    await expect(page.getByTestId('marketplace.filter.panel')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-10-CATALOG-FILTER-PANEL',
      page.getByTestId('marketplace.filter.panel'),
    );
    await page.getByTestId('marketplace.filter.toggle').click();

    await page.getByTestId('marketplace.type.CAMERA_BODY').click();
    await expect(page.getByTestId('marketplace.loading')).toBeHidden({ timeout: 15_000 });
    await captureShot(page, testInfo, 'SCR-10-CATALOG-FILTERED');
    await page.getByTestId('marketplace.type.ALL').click();

    await page.getByTestId('marketplace.search').fill('__NO_MATCHING_GEAR_2026__');
    await expect(page.getByTestId('marketplace.empty')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-10-CATALOG-EMPTY', page.getByTestId('marketplace.empty'));
    await page.getByTestId('marketplace.search').fill('');

    const listingCard = page.locator('[data-testid^="marketplace.card."]').first();
    if ((await listingCard.count()) > 0) {
      await listingCard.click();
      await expect(page.getByTestId('marketplace.detail.screen')).toBeVisible();
      await expect(page.getByTestId('marketplace.detail.loading')).toBeHidden({ timeout: 15_000 });
      await captureShot(page, testInfo, 'SCR-11-BASE');

      const secondThumb = page.getByTestId('marketplace.detail.thumb.1');
      if ((await secondThumb.count()) > 0) {
        await secondThumb.click();
        await expect(page.getByTestId('marketplace.detail.counter')).toBeVisible();
      }

      const featuredPhoto = page
        .locator('[data-testid^="marketplace.detail.photo."][data-testid$=".pressable"]')
        .first();
      if ((await featuredPhoto.count()) > 0) {
        await featuredPhoto.click();
        await expect(page.getByTestId('marketplace.detail.lightbox.close')).toBeVisible();
        await captureShot(page, testInfo, 'SCR-11-LIGHTBOX');
        await page.getByTestId('marketplace.detail.lightbox.close').click();
      }
    }

    await page.route('**/api/v1/public/consignment-listings?*', async (route) => {
      await fulfillProblem(route, 500, 'INTERNAL_ERROR', 'Không thể tải danh sách ký gửi.');
    });
    await page.goto('/marketplace');
    await expect(page.getByTestId('marketplace.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-10-CATALOG-ERR', page.getByTestId('marketplace.error'));
  });

  test('SCR-10-CONSIGN: Consign booking live form, client validation, and route-mocked confirmation', async ({
    page,
  }, testInfo) => {
    await page.goto('/marketplace?tab=consign');
    await expect(page.getByTestId('marketplace.form.item-name')).toBeVisible();
    await expect(page.getByTestId('marketplace.form.labs-loading')).toBeHidden({ timeout: 15_000 });
    await captureShot(page, testInfo, 'SCR-10-CONSIGN-BASE');

    await page.getByTestId('marketplace.form.submit').click();
    await expect(page.getByTestId('marketplace.form.error')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-10-CONSIGN-ERR-VALIDATION',
      page.getByTestId('marketplace.form.error'),
    );

    const labChip = page.locator('[data-testid^="marketplace.form.lab."]').first();
    if ((await labChip.count()) > 0) {
      await labChip.click();
    }

    await page.route('**/api/v1/public/film-labs/*/consignment-slots*', async (route) => {
      await fulfillJson(route, [
        {
          slotStartAt: '2026-12-20T09:00:00Z',
          slotEndAt: '2026-12-20T09:30:00Z',
          capacity: 3,
          bookedCount: 0,
          available: true,
        },
      ]);
    });
    await page.route('**/api/v1/consignments/bookings', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      await fulfillJson(route, {
        id: 910,
        bookingCode: 'CSG-2026-0910',
        sellerAccountId: 10,
        filmLabId: 101,
        slotStartAt: '2026-12-20T09:00:00Z',
        slotEndAt: '2026-12-20T09:30:00Z',
        status: 'BOOKED',
        checkedInAt: null,
        item: null,
        createdAt: '2026-12-15T10:00:00Z',
      });
    });

    await page.locator('[data-testid^="marketplace.form.date."]').nth(1).click();
    const firstSlot = page.locator('[data-testid^="marketplace.form.slot."]').first();
    await expect(firstSlot).toBeVisible();
    await firstSlot.click();
    await page.getByTestId('marketplace.form.item-name').fill('Canon AE-1 Program + FD 50mm');
    await page
      .getByTestId('marketplace.form.description')
      .fill('Máy hoạt động tốt mọi tốc độ, đo sáng nhạy, view sạch.');
    await page.getByTestId('marketplace.form.desired-price').fill('4800000');
    await page.getByTestId('marketplace.form.submit').click();
    await expect(page.getByTestId('marketplace.form.confirmation')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-10-CONSIGN-CONFIRMED',
      page.getByTestId('marketplace.form.confirmation'),
    );
  });

  test('SCR-10-MINE: Live mine tab, payout/offer errors, seller negotiation & counter/reject, lightbox, buyer detail', async ({
    page,
  }, testInfo) => {
    await page.goto('/marketplace?tab=mine');
    await expect(page.getByTestId('marketplace.mine.payout-submit')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-10-MINE-BASE');

    await page.getByTestId('marketplace.mine.payout-bank').fill('');
    await page.getByTestId('marketplace.mine.payout-submit').click();
    await expect(page.getByTestId('marketplace.mine.payout-error')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-10-MINE-PAYOUT-ERR',
      page.getByTestId('marketplace.mine.payout-error'),
    );

    await page.route('**/api/v1/consignments/items?*', async (route) => {
      const url = new URL(route.request().url());
      const status = url.searchParams.get('status');
      const filtered = status
        ? MOCK_SELLER_ITEMS.filter((item) => item.status === status)
        : MOCK_SELLER_ITEMS;
      await fulfillJson(route, buildPageResponse(filtered));
    });
    await page.route('**/api/v1/consignments/items/601', async (route) => {
      await fulfillJson(route, buildSellerItemDetail(601, 'LAB'));
    });
    await page.route('**/api/v1/consignments/items/602', async (route) => {
      await fulfillJson(route, buildSellerItemDetail(602, 'SELLER'));
    });
    await page.route('**/api/v1/consignments/items/603', async (route) => {
      await fulfillJson(route, buildSellerItemDetail(603, 'LAB'));
    });
    await page.route('**/api/v1/consignments/offers/71/counter', async (route) => {
      await fulfillProblem(
        route,
        409,
        'CONSIGNMENT_OFFER_CONFLICT',
        'Lab đã khóa thương lượng cho phiên hiện tại.',
      );
    });
    await page.route('**/api/v1/consignment-sales?*', async (route) => {
      await fulfillJson(route, buildPageResponse(MOCK_BUYER_SALES));
    });
    await page.route('**/api/v1/consignment-sales/851', async (route) => {
      await fulfillJson(route, MOCK_BUYER_SALES[0]);
    });

    await page.goto('/marketplace?tab=mine');
    await expect(page.getByTestId('marketplace.mine.offers-card')).toBeVisible();
    await page.getByTestId('marketplace.mine.section.offers').click();
    await expect(page.getByTestId('marketplace.mine.item-offer-timeline')).toBeVisible();
    await expect(page.getByTestId('marketplace.mine.item-corrected-name')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-10-MINE-OFFERS-AUTO',
      page.getByTestId('marketplace.mine.offers-card'),
    );

    await page.getByTestId('marketplace.mine.offer-select.603').click();
    await expect(page.getByTestId('marketplace.mine.item-offer-expired')).toBeVisible();
    await expect(page.getByTestId('marketplace.mine.item-accept-offer')).toBeDisabled();
    await captureShot(
      page,
      testInfo,
      'SCR-10-MINE-OFFER-EXPIRED',
      page.getByTestId('marketplace.mine.item-offer-expired'),
    );

    await page.getByTestId('marketplace.mine.section.items').click();
    await page.getByTestId('marketplace.mine.items-group.NEGOTIATION').click();
    await expect(page.getByTestId('marketplace.mine.item-detail-btn.601')).toBeVisible();
    await page.getByTestId('marketplace.mine.item-detail-btn.601').click();
    await expect(page.getByTestId('marketplace.mine.item-detail')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-10-MINE-ITEM-DETAIL',
      page.getByTestId('marketplace.mine.item-detail'),
    );

    await page.getByTestId('marketplace.mine.item-photo.thumb.1').click();
    await page.getByTestId('marketplace.mine.item-photo.photo.1.pressable').click();
    await expect(page.getByTestId('marketplace.mine.item-photo.lightbox.close')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-10-MINE-ITEM-LIGHTBOX');
    await page.getByTestId('marketplace.mine.item-photo.lightbox.close').click();

    await page.getByTestId('marketplace.mine.item-counter-offer').click();
    await expect(page.getByTestId('marketplace.mine.item-counter-price')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-10-MINE-COUNTER-FORM',
      page.getByTestId('marketplace.mine.item-counter-submit'),
    );

    await page.getByTestId('marketplace.mine.item-counter-price').fill('7200000');
    await page.getByTestId('marketplace.mine.item-counter-justification').fill('Máy sưu tầm kèm filter BW');
    await page.getByTestId('marketplace.mine.item-counter-submit').click();
    await expect(page.getByTestId('marketplace.mine.item-accept-error')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-10-MINE-COUNTER-ERR',
      page.getByTestId('marketplace.mine.item-accept-error'),
    );
    await page.getByTestId('marketplace.mine.item-counter-cancel').click();

    await page.getByTestId('marketplace.mine.item-decline-offer').click();
    await expect(page.getByTestId('marketplace.mine.item-decline-reason-input')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-10-MINE-REJECT-FORM',
      page.getByTestId('marketplace.mine.item-decline-confirm'),
    );
    await page.getByTestId('marketplace.mine.item-decline-cancel').click();

    await page.getByTestId('marketplace.mine.item-detail-btn.602').click();
    await expect(page.getByTestId('marketplace.mine.item-detail')).toContainText(
      /đang chờ Film Lab phản hồi/i,
    );
    await captureShot(
      page,
      testInfo,
      'SCR-10-MINE-SELLER-WAITING',
      page.getByTestId('marketplace.mine.item-detail'),
    );

    await page.getByTestId('marketplace.mine.section.purchases').click();
    await expect(page.getByTestId('marketplace.mine.buyer-sale-btn.851')).toBeVisible();
    await page.getByTestId('marketplace.mine.buyer-sale-btn.851').click();
    await expect(page.getByTestId('marketplace.mine.buyer-sale-detail')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-10-MINE-BUYER-DETAIL',
      page.getByTestId('marketplace.mine.buyer-sale-detail'),
    );
  });

  test('SCR-11-ROUTES: ConsignmentListingDetailScreen invalid ID, pickup-required, VNPay purchase, self-purchase error', async ({
    page,
  }, testInfo) => {
    await page.goto('/marketplace/not-a-number');
    await expect(page.getByTestId('marketplace.detail.error')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-11-ERR-INVALID-ID',
      page.getByTestId('marketplace.detail.error'),
    );

    await page.route('**/api/v1/public/consignment-listings/99', async (route) => {
      await fulfillJson(route, MOCK_LISTING_DETAIL_PICKUP_ONLY);
    });
    await page.goto('/marketplace/99');
    await expect(page.getByTestId('marketplace.detail.pickup-required')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-11-PICKUP-REQUIRED',
      page.getByTestId('marketplace.detail.pickup-required'),
    );

    await page.unroute('**/api/v1/public/consignment-listings/99');
    await page.route('**/api/v1/public/consignment-listings/99', async (route) => {
      await fulfillJson(route, { ...MOCK_LISTING_DETAIL_PICKUP_ONLY, isPickupAtLab: true });
    });
    await page.route('**/api/v1/consignment-listings/99/purchases', async (route) => {
      await fulfillProblem(
        route,
        422,
        'CONSIGNMENT_SELF_PURCHASE_FORBIDDEN',
        'Bạn không thể tự mua thiết bị do chính mình ký gửi.',
      );
    });
    await page.goto('/marketplace/99');
    await page.getByTestId('marketplace.detail.buy-btn').click();
    await expect(page.getByTestId('marketplace.detail.buy-error')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-11-ERR-SELF-PURCHASE',
      page.getByTestId('marketplace.detail.buy-error'),
    );

    await page.unroute('**/api/v1/consignment-listings/99/purchases');
    await page.route('**/api/v1/consignment-listings/99/purchases', async (route) => {
      await fulfillJson(route, {
        id: 880,
        saleCode: 'SALE-2026-0880',
        consignmentListingId: 99,
        listingStatus: 'LOCKED',
        consignmentItemId: 699,
        itemStatus: 'LISTED',
        filmLabId: 101,
        buyerAccountId: 10,
        paymentMethod: 'ONLINE',
        handoverMethod: 'PICKUP_AT_LAB',
        status: 'AWAITING_PAYMENT',
        itemPriceVnd: 3200000,
        shippingFeeVnd: 0,
        totalVnd: 3200000,
        consignmentFeeRate: 0.05,
        consignmentFeeVnd: 160000,
        commissionRate: 0.05,
        commissionVnd: 160000,
        sellerPayoutVnd: 2880000,
        paymentDueAt: '2026-12-16T12:00:00Z',
        handedOverAt: null,
        returnWindowEndsAt: null,
        paymentLink: {
          paymentId: 990,
          transactionCode: 'TXN-CSG-880',
          paymentUrl: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_Amount=320000000',
          expiresAt: '2026-12-15T18:00:00Z',
        },
        handover: null,
        createdAt: '2026-12-15T12:00:00Z',
      });
    });
    await page.getByTestId('marketplace.detail.buy-btn').click();
    await expect(page.getByTestId('vnpay.close')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-11-SALE-CREATED-VNPAY');
    await page.getByTestId('vnpay.close').click();
  });
});
