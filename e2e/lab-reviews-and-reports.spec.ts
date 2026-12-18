import { captureShot, expect, fulfillJson, fulfillProblem, test } from './support/fixtures';
import {
  buildMockOrderDetail,
  buildPageResponse,
  MOCK_LAB_DETAIL_101,
  MOCK_LAB_SUMMARIES,
  MOCK_ORDER_NON_CANCELLABLE,
  TINY_ALT_PNG_DATA_URI,
  TINY_PNG_DATA_URI,
} from './support/mock-payloads';

test.describe('Lab Reviews & Content Reports (Plan 2)', () => {
  test('P2-LIVE: Staging read probes for public lab reviews and private my-reviews / my-reports', async ({
    page,
  }, testInfo) => {
    await page.goto('/services');
    await expect(page.getByTestId('services.screen')).toBeVisible();
    await expect(page.getByTestId('services.loading')).toBeHidden({ timeout: 15_000 });
    const firstLab = page.locator('[data-testid^="services.lab."]').first();
    await expect(firstLab).toBeVisible({ timeout: 15_000 });
    await firstLab.click();

    await expect(page.getByTestId('services.lab-detail.modal')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('services.lab.reviews.summary')).toBeVisible({ timeout: 15_000 });
    await captureShot(
      page,
      testInfo,
      'P2-LAB-REVIEWS-LIVE',
      page.getByTestId('services.lab.reviews.summary'),
    );
    await page.getByTestId('services.lab-detail.close').click();

    await page.goto('/orders');
    await expect(page.getByTestId('orders.screen')).toBeVisible();
    await page.getByTestId('orders.my-reviews.open').click();
    await expect(page.getByTestId('my-reviews.modal')).toBeVisible();
    await expect(page.getByTestId('my-reviews.loading')).toBeHidden({ timeout: 15_000 });
    await captureShot(page, testInfo, 'P2-MY-REVIEWS-LIVE');
    await page.getByTestId('my-reviews.close').click();

    await page.goto('/community');
    await expect(page.getByTestId('community.screen')).toBeVisible();
    await page.getByTestId('community.my-reports.open').click();
    await expect(page.getByTestId('my-reports.modal')).toBeVisible();
    await expect(page.getByTestId('my-reports.loading')).toBeHidden({ timeout: 15_000 });
    await captureShot(page, testInfo, 'P2-MY-REPORTS-LIVE');
  });

  test('P2-ORDER-REVIEW: CLOSED order composer validation, submit, display reply, and edit photo removal', async ({
    page,
  }, testInfo) => {
    const closedOrderSummary = {
      ...MOCK_ORDER_NON_CANCELLABLE,
      id: 499,
      orderCode: 'ORD-499-CLOSED',
      status: 'CLOSED',
    };
    const closedOrderDetail = {
      ...buildMockOrderDetail(499),
      id: 499,
      orderCode: 'ORD-499-CLOSED',
      status: 'CLOSED',
    };

    let savedReview: Record<string, unknown> | null = null;

    await page.route('**/api/v1/orders?*', async (route) => {
      await fulfillJson(route, buildPageResponse([closedOrderSummary]));
    });
    await page.route('**/api/v1/orders/499', async (route) => {
      await fulfillJson(route, closedOrderDetail);
    });
    await page.route('**/api/v1/orders/499/review', async (route) => {
      const method = route.request().method();
      if (method === 'GET') {
        if (!savedReview) {
          await fulfillProblem(route, 404, 'REVIEW_NOT_FOUND', 'Chưa có đánh giá.', {
            canReview: true,
            reasonIfNot: null,
          });
          return;
        }
        await fulfillJson(route, savedReview);
        return;
      }
      if (method === 'POST') {
        savedReview = {
          id: 901,
          serviceOrderId: 499,
          orderCode: 'ORD-499-CLOSED',
          filmLabId: 101,
          labName: 'Saigon Analog Studio',
          rating: 5,
          content: 'Lab tráng scan rất cẩn thận, màu sắc hài hòa và giao ảnh nhanh.',
          photos: [
            { id: 301, displayOrder: 0, url: TINY_PNG_DATA_URI },
            { id: 302, displayOrder: 1, url: TINY_ALT_PNG_DATA_URI },
          ],
          status: 'VISIBLE',
          author: { id: 10, displayName: 'Minh Khôi', avatarUrl: null },
          labReply: 'Cảm ơn bạn đã tin tưởng Saigon Analog Studio!',
          labRepliedAt: '2026-12-18T11:30:00Z',
          createdAt: '2026-12-18T10:00:00Z',
          updatedAt: '2026-12-18T10:00:00Z',
          editableUntil: '2099-12-25T10:00:00Z',
        };
        await fulfillJson(route, savedReview, 201);
      }
    });
    await page.route('**/api/v1/reviews/901', async (route) => {
      if (route.request().method() === 'PUT') {
        savedReview = {
          ...(savedReview ?? {}),
          rating: 4,
          content: 'Đã cập nhật nhận xét sau khi xem ảnh trên màn hình lớn.',
          photos: [{ id: 302, displayOrder: 0, url: TINY_ALT_PNG_DATA_URI }],
          updatedAt: '2026-12-18T12:00:00Z',
        };
        await fulfillJson(route, savedReview);
      }
    });

    await page.goto('/orders');
    await expect(page.getByTestId('orders.screen')).toBeVisible();
    await page.getByTestId('orders.filter.all').click();
    await expect(page.getByTestId('orders.review.open-composer')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('orders.review.open-composer').click();

    await expect(page.getByTestId('orders.review.composer')).toBeVisible();
    await page.getByTestId('orders.review.content').fill('Ngắn dưới 20 ký tự');
    await page.getByTestId('orders.review.submit').click();
    await expect(page.getByTestId('orders.review.form-error')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'P2-ORDER-REVIEW-VALIDATION',
      page.getByTestId('orders.review.form-error'),
    );

    await page
      .getByTestId('orders.review.content')
      .fill('Lab tráng scan rất cẩn thận, màu sắc hài hòa và giao ảnh nhanh.');
    await page.getByTestId('orders.review.star.5').click();
    await page.getByTestId('orders.review.submit').click();

    await expect(page.getByTestId('orders.review.card')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Cảm ơn bạn đã tin tưởng Saigon Analog Studio/)).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'P2-ORDER-REVIEW-SUBMITTED',
      page.getByTestId('orders.review.card'),
    );

    await page.getByTestId('orders.review.edit').click();
    await expect(page.getByTestId('orders.review.photo-remove-existing.301')).toBeVisible();
    await page.getByTestId('orders.review.photo-remove-existing.301').click();
    await expect(page.getByTestId('orders.review.photo-remove-existing.301')).toBeHidden();
    await page.getByTestId('orders.review.star.4').click();
    await page
      .getByTestId('orders.review.content')
      .fill('Đã cập nhật nhận xét sau khi xem ảnh trên màn hình lớn.');
    await captureShot(page, testInfo, 'P2-ORDER-REVIEW-EDIT-MODAL');
    await page.getByTestId('orders.review.submit').click();

    await expect(page.getByText('Đánh giá của bạn: 4/5 sao')).toBeVisible({ timeout: 15_000 });
  });

  test('P2-LAB-REVIEWS-AND-REPORTS: Lab rating breakdown, star filter, report 429/409 feedback & my-reports', async ({
    page,
  }, testInfo) => {
    await page.route('**/api/v1/public/film-labs?*', async (route) => {
      await fulfillJson(route, buildPageResponse(MOCK_LAB_SUMMARIES));
    });
    await page.route('**/api/v1/public/film-labs/101', async (route) => {
      await fulfillJson(route, MOCK_LAB_DETAIL_101);
    });
    await page.route('**/api/v1/public/film-labs/101/reviews/summary', async (route) => {
      await fulfillJson(route, {
        averageRating: 4.5,
        reviewCount: 2,
        distribution: { '1': 0, '2': 0, '3': 0, '4': 1, '5': 1 },
      });
    });
    await page.route('**/api/v1/public/film-labs/101/reviews?*', async (route) => {
      const ratingParam = new URL(route.request().url()).searchParams.get('rating');
      const allReviews = [
        {
          id: 91,
          serviceOrderId: null,
          orderCode: null,
          filmLabId: 101,
          labName: 'Saigon Analog Studio',
          rating: 5,
          content: 'Tráng Portra 400 giữ chi tiết highlight cực kỳ tốt.',
          photos: [{ id: 301, displayOrder: 0, url: TINY_PNG_DATA_URI }],
          status: 'VISIBLE',
          author: { id: 88, displayName: 'Lan Nguyễn', avatarUrl: null },
          labReply: 'Cảm ơn chị Lan đã ghé Studio!',
          labRepliedAt: '2026-12-18T11:00:00Z',
          createdAt: '2026-12-18T09:00:00Z',
          updatedAt: '2026-12-18T09:00:00Z',
          editableUntil: '2026-12-25T09:00:00Z',
        },
        {
          id: 92,
          serviceOrderId: null,
          orderCode: null,
          filmLabId: 101,
          labName: 'Saigon Analog Studio',
          rating: 4,
          content: 'Đóng gói phim cẩn thận, thời gian trả scan hợp lý.',
          photos: [],
          status: 'VISIBLE',
          author: { id: 89, displayName: 'Hùng Trần', avatarUrl: null },
          labReply: null,
          labRepliedAt: null,
          createdAt: '2026-12-17T09:00:00Z',
          updatedAt: '2026-12-17T09:00:00Z',
          editableUntil: '2026-12-24T09:00:00Z',
        },
      ];
      const filtered = ratingParam
        ? allReviews.filter((item) => String(item.rating) === ratingParam)
        : allReviews;
      await fulfillJson(route, buildPageResponse(filtered));
    });

    let reportCallCount = 0;
    await page.route('**/api/v1/content-reports', async (route) => {
      reportCallCount += 1;
      if (reportCallCount === 1) {
        await fulfillProblem(
          route,
          429,
          'REPORT_DAILY_LIMIT_EXCEEDED',
          'Bạn đã vượt quá giới hạn báo cáo trong ngày.',
        );
        return;
      }
      await fulfillProblem(
        route,
        409,
        'REPORT_ALREADY_SUBMITTED',
        'Bạn đã gửi báo cáo cho nội dung này trước đó.',
      );
    });

    await page.route('**/api/v1/me/content-reports?*', async (route) => {
      await fulfillJson(
        route,
        buildPageResponse([
          {
            id: 501,
            targetType: 'LAB_REVIEW',
            targetId: 91,
            violationType: 'SPAM',
            description: 'Chứa liên kết quảng cáo ngoài hệ thống.',
            status: 'HANDLED',
            outcome: 'CONTENT_ACTIONED',
            createdAt: '2026-12-18T10:00:00Z',
            handledAt: '2026-12-18T10:45:00Z',
          },
        ]),
      );
    });

    await page.goto('/services');
    await page.getByTestId('services.lab.101').click();
    await expect(page.getByTestId('services.lab-detail.modal')).toBeVisible();
    await expect(page.getByTestId('services.lab.reviews.summary')).toBeVisible();
    await expect(page.getByText('4.5')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'P2-LAB-RATING-BREAKDOWN',
      page.getByTestId('services.lab.reviews.section'),
    );

    await page.getByTestId('services.lab.reviews.filter.5').click();
    await expect(page.getByTestId('services.lab.reviews.report.91')).toBeVisible();

    await page.getByTestId('services.lab.reviews.report.91').click();
    await expect(page.getByTestId('report-modal.container')).toBeVisible();

    await page.getByTestId('report-modal.submit').click();
    await expect(page.getByTestId('report-modal.error')).toHaveText(/giới hạn/i);
    await captureShot(
      page,
      testInfo,
      'P2-REPORT-ERR-429',
      page.getByTestId('report-modal.error'),
    );

    await page.getByTestId('report-modal.submit').click();
    await expect(page.getByTestId('report-modal.error')).toHaveText(/trước đó/i);
    await captureShot(
      page,
      testInfo,
      'P2-REPORT-ERR-409',
      page.getByTestId('report-modal.error'),
    );

    await page.getByTestId('report-modal.close').click();
    await page.getByTestId('services.lab-detail.close').click();

    await page.goto('/profile');
    await page.getByTestId('profile.my-reports.open').click();
    await expect(page.getByTestId('my-reports.item.501')).toBeVisible();
    await captureShot(page, testInfo, 'P2-MY-REPORTS-MOCKED');
  });
});
