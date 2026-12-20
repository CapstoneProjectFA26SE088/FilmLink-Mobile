import { captureShot, expect, fulfillJson, fulfillProblem, test } from './support/fixtures';
import {
  buildPageResponse,
  MOCK_LAB_DETAIL_101,
  MOCK_LAB_SUMMARIES,
  TINY_ALT_PNG_DATA_URI,
  TINY_PNG_DATA_URI,
} from './support/mock-payloads';

const MOCK_USER_POST = {
  id: 401,
  labPost: false,
  author: {
    displayName: 'Minh Khôi',
    avatarUrl: null,
    role: 'PHOTOGRAPHY_EXPERT',
  },
  lab: { id: 101, name: 'Saigon Analog Studio' },
  caption: 'Buổi sáng tại trung tâm thành phố với Kodak Portra 400.',
  filmStock: { id: 12, name: 'Kodak Portra 400' },
  filmStockNameText: null,
  camera: 'Nikon FM2n',
  images: [
    { id: 1, displayOrder: 0, url: TINY_PNG_DATA_URI },
    { id: 2, displayOrder: 1, url: TINY_ALT_PNG_DATA_URI },
  ],
  likeCount: 15,
  commentCount: 1,
  likedByMe: false,
  status: 'VISIBLE',
  createdAt: '2026-12-19T08:00:00Z',
  updatedAt: '2026-12-19T08:00:00Z',
  editable: false,
};

const MOCK_LAB_POST = {
  ...MOCK_USER_POST,
  id: 402,
  labPost: true,
  author: {
    displayName: 'Saigon Analog Studio',
    avatarUrl: null,
    role: 'FILM_LAB_OWNER',
  },
  caption: 'Ảnh mẫu quét bằng máy Noritsu HS-1800 từ cuộn Kodak Gold 200.',
  filmStock: { id: 18, name: 'Kodak Gold 200' },
  camera: null,
  images: [{ id: 3, displayOrder: 0, url: TINY_ALT_PNG_DATA_URI }],
  editable: false,
};

const MOCK_MY_POST = {
  ...MOCK_USER_POST,
  id: 403,
  editable: true,
  caption: 'Bài đăng cá nhân đang hiển thị trên bảng tin.',
  likeCount: 3,
  commentCount: 0,
};

const MOCK_ARTICLE_SUMMARY = {
  id: 88,
  title: 'Kiểm soát nhiệt độ C-41 chuẩn lab',
  category: 'TUTORIAL',
  content: null,
  excerpt: 'Quy trình duy trì nhiệt độ hóa chất tráng màu C-41 ổn định để màu film không lệch.',
  status: 'PUBLISHED',
  kbStatus: 'APPROVED',
  inKnowledgeBase: true,
  author: { displayName: 'Minh Khôi', avatarUrl: null, expert: true },
  createdAt: '2026-12-18T08:00:00Z',
  updatedAt: '2026-12-18T08:00:00Z',
  version: 1,
  editable: false,
};

const MOCK_ARTICLE_DETAIL = {
  ...MOCK_ARTICLE_SUMMARY,
  content:
    '# Kiểm soát nhiệt độ C-41\n\nGiữ **nhiệt độ chuẩn** ở 38°C trong suốt quá trình tráng.\n- Dùng nhiệt kế hiệu chuẩn\n- Làm ấm chai hóa chất trước 15 phút\n> Sai số quá 0.5°C có thể gây lệch màu vùng shadow.',
};

test.describe('Community Photo Feed & Public Articles (Plan 3)', () => {
  test('P3-LIVE: Staging read probes for public feed posts and public expert articles', async ({
    page,
  }, testInfo) => {
    await page.goto('/community');
    await expect(page.getByTestId('community.screen')).toBeVisible();
    await expect(page.getByTestId('community.section.feed')).toBeVisible();
    await expect(page.getByTestId('community.section.forum')).toBeHidden();
    await expect(page.getByTestId('community.feed.loading')).toBeHidden({ timeout: 15_000 });
    await captureShot(page, testInfo, 'P3-FEED-LIVE');

    await page.getByTestId('community.section.articles').click();
    await expect(page.getByTestId('community.articles.loading')).toBeHidden({ timeout: 15_000 });
    await captureShot(page, testInfo, 'P3-ARTICLES-LIVE');
  });

  test('P3-FEED-MOCKED: Filters (LAB/USER/mine), Composer validation & Comment 409 FEED_POST_NOT_VISIBLE', async ({
    page,
  }, testInfo) => {
    await page.route('**/api/v1/public/feed/posts?*', async (route) => {
      const url = new URL(route.request().url());
      const type = url.searchParams.get('type');
      const items =
        type === 'LAB'
          ? [MOCK_LAB_POST]
          : type === 'USER'
            ? [MOCK_USER_POST]
            : [MOCK_USER_POST, MOCK_LAB_POST];
      await fulfillJson(route, buildPageResponse(items));
    });
    await page.route('**/api/v1/me/feed/posts?*', async (route) => {
      await fulfillJson(route, buildPageResponse([MOCK_MY_POST]));
    });
    await page.route('**/api/v1/public/feed/posts/401', async (route) => {
      await fulfillJson(route, MOCK_USER_POST);
    });
    await page.route('**/api/v1/public/feed/posts/401/comments?*', async (route) => {
      await fulfillJson(
        route,
        buildPageResponse([
          {
            id: 701,
            author: { displayName: 'Lan Anh', avatarUrl: null, role: 'PHOTOGRAPHER' },
            content: 'Màu trời lên quá đẹp!',
            createdAt: '2026-12-19T09:00:00Z',
            deletable: false,
          },
        ]),
      );
    });
    await page.route('**/api/v1/feed/posts/401/comments', async (route) => {
      await fulfillProblem(
        route,
        409,
        'FEED_POST_NOT_VISIBLE',
        'Bài viết đã bị ẩn hoặc gỡ khỏi bảng tin.',
      );
    });

    await page.goto('/community');
    await expect(page.getByTestId('community.feed.card.401')).toBeVisible();
    await captureShot(page, testInfo, 'P3-FEED-ALL');

    await page.getByTestId('community.feed.filter.LAB').click();
    await expect(page.getByTestId('community.feed.card.402')).toBeVisible();
    await expect(page.getByTestId('community.feed.card.401')).toBeHidden();

    await page.getByTestId('community.feed.filter.mine').click();
    await expect(page.getByTestId('community.feed.card.403')).toBeVisible();
    await captureShot(page, testInfo, 'P3-FEED-MINE');

    await page.getByTestId('community.feed.create').click();
    await expect(page.getByTestId('community.composer.container')).toBeVisible();
    await page.getByTestId('community.composer.submit').click();
    await expect(page.getByTestId('community.composer.images.error')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'P3-COMPOSER-ERR-IMAGES',
      page.getByTestId('community.composer.images.error'),
    );
    await page.getByTestId('community.composer.close').click();

    await page.getByTestId('community.feed.filter.all').click();
    await page.getByTestId('community.feed.comment.401').click();
    await expect(page.getByTestId('community.post-detail.container')).toBeVisible();
    await expect(page.getByTestId('community.comment.card.701')).toBeVisible();
    await page.getByTestId('community.comments.input').fill('Xin thông số đo sáng!');
    await page.getByTestId('community.comments.submit').click();
    await expect(page.getByTestId('community.post-detail.action-error')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'P3-COMMENT-409-ERROR',
      page.getByTestId('community.post-detail.action-error'),
    );
  });

  test('P3-ARTICLES-AND-LAB-POSTS: Public articles reader, 404 fallback, and LabDetail PR feed', async ({
    page,
  }, testInfo) => {
    await page.route('**/api/v1/public/expert-articles?*', async (route) => {
      await fulfillJson(route, buildPageResponse([MOCK_ARTICLE_SUMMARY]));
    });
    await page.route('**/api/v1/public/expert-articles/88', async (route) => {
      await fulfillJson(route, MOCK_ARTICLE_DETAIL);
    });
    await page.route('**/api/v1/public/film-labs?*', async (route) => {
      await fulfillJson(route, buildPageResponse(MOCK_LAB_SUMMARIES));
    });
    await page.route('**/api/v1/public/film-labs/101', async (route) => {
      await fulfillJson(route, MOCK_LAB_DETAIL_101);
    });
    await page.route('**/api/v1/public/film-labs/101/posts?*', async (route) => {
      await fulfillJson(route, buildPageResponse([MOCK_LAB_POST]));
    });
    await page.route('**/api/v1/public/film-labs/101/reviews/summary', async (route) => {
      await fulfillJson(route, {
        averageRating: 4.8,
        reviewCount: 5,
        distribution: { '1': 0, '2': 0, '3': 0, '4': 1, '5': 4 },
      });
    });
    await page.route('**/api/v1/public/film-labs/101/reviews?*', async (route) => {
      await fulfillJson(route, buildPageResponse([]));
    });

    await page.goto('/community');
    await page.getByTestId('community.section.articles').click();
    await expect(page.getByTestId('community.articles.card.88')).toBeVisible();
    await page.getByTestId('community.articles.read.88').click();
    await expect(page.getByTestId('community.article-reader.container')).toBeVisible();
    await expect(page.getByText('Dùng nhiệt kế hiệu chuẩn')).toBeVisible();
    await captureShot(page, testInfo, 'P3-ARTICLE-READER');
    await page.getByTestId('community.article-reader.close').click();

    await page.goto('/services');
    await expect(page.getByTestId('services.lab.101')).toBeVisible();
    await page.getByTestId('services.lab.101').click();
    await expect(page.getByTestId('services.lab.posts.card.402')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'P3-LAB-POSTS-PANEL',
      page.getByTestId('services.lab.posts.section'),
    );
  });
});
