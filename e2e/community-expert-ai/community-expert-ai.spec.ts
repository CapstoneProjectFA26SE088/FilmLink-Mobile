import {
  captureShot,
  expect,
  fulfillJson,
  fulfillProblem,
  injectRoleSession,
  test,
} from '../support/fixtures';
import {
  buildPageResponse,
  MOCK_ARCHIVE_ROLL_DETAIL,
  MOCK_NEG_PREVIEW_SESSION_AWAITING,
  MOCK_NEG_PREVIEW_SESSION_READY,
  TINY_ALT_PNG_DATA_URI,
  TINY_PNG_DATA_URI,
} from '../support/mock-payloads';

test.describe('Community, Expert, AI Advisor & Negative Preview (SCR-12..SCR-17)', () => {
  test('SCR-12, SCR-13 & SCR-14: Hidden tab guards (PHOTOGRAPHER) & live staging ExpertUpgrade probe', async ({
    page,
  }, testInfo) => {
    await page.goto('/community');
    await expect(page.getByTestId('community.screen')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-12-HIDDEN-TAB');

    await page.goto('/expert');
    await expect(page.getByTestId('expert.studio.locked')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-13-LOCKED-HIDDEN-TAB');

    await page.goto('/expert-upgrade');
    await expect(page.getByTestId('expert.upgrade.screen')).toBeVisible();
    await expect(
      page
        .getByTestId('expert.upgrade.submit')
        .or(page.getByTestId('expert.upgrade.status-card')),
    ).toBeVisible();
    await captureShot(page, testInfo, 'SCR-14-LIVE-PROBE');
  });

  test('SCR-14-MOCKED: ExpertUpgrade validation, PENDING_REVIEW submit & REJECTED resubmit', async ({
    page,
  }, testInfo) => {
    let submittedApplication: Record<string, unknown> | null = null;
    await page.route('**/api/v1/me/expert-application', async (route) => {
      if (!submittedApplication) {
        await fulfillProblem(
          route,
          404,
          'RESOURCE_NOT_FOUND',
          'Chưa tìm thấy hồ sơ nâng cấp Chuyên gia.',
        );
        return;
      }
      await fulfillJson(route, submittedApplication);
    });
    await page.route('**/api/v1/expert-applications', async (route) => {
      const payload = route.request().postDataJSON() as {
        portfolioUrls: string[];
        experienceSummary: string;
      };
      submittedApplication = {
        id: 14,
        status: 'PENDING_REVIEW',
        portfolioUrls: payload.portfolioUrls,
        experienceSummary: payload.experienceSummary,
        rejectionReason: null,
        reviewedAt: null,
        createdAt: '2026-12-18T08:00:00Z',
      };
      await fulfillJson(route, submittedApplication, 201);
    });

    await page.goto('/expert-upgrade');
    await expect(page.getByTestId('expert.upgrade.submit')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-14-BASE');

    await page.getByTestId('expert.upgrade.experience').fill('Ít hơn 50 ký tự');
    await page.getByTestId('expert.upgrade.submit').click();
    await expect(page.getByTestId('expert.upgrade.portfolio-error')).toBeVisible();
    await expect(page.getByText(/tối thiểu 50 ký tự/i)).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-14-ERR-VALIDATION',
      page.getByTestId('expert.upgrade.portfolio-error'),
    );

    await page
      .getByTestId('expert.upgrade.portfolio.0')
      .fill('https://filmlink.vn/portfolio/minhkhoi');
    await page
      .getByTestId('expert.upgrade.experience')
      .fill('Hơn 6 năm kinh nghiệm chụp, tráng phim C-41/BW và rọi ảnh thủ công tại phòng lab.');
    await page.getByTestId('expert.upgrade.submit').click();
    await expect(page.getByTestId('expert.upgrade.status-card')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-14-PENDING',
      page.getByTestId('expert.upgrade.status-card'),
    );

    submittedApplication = {
      id: 15,
      status: 'REJECTED',
      portfolioUrls: ['https://filmlink.vn/portfolio/minhkhoi'],
      experienceSummary:
        'Hơn 6 năm kinh nghiệm chụp, tráng phim C-41/BW và rọi ảnh thủ công tại phòng lab.',
      rejectionReason: 'Cần bổ sung thêm bộ ảnh tráng ECN-2 thực tế.',
      reviewedAt: '2026-12-18T09:00:00Z',
      createdAt: '2026-12-18T08:00:00Z',
    };
    await page.goto('/expert-upgrade');
    await expect(page.getByTestId('expert.upgrade.rejection-reason')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-14-REJECTED');

    await page.getByTestId('expert.upgrade.resubmit').click();
    await expect(page.getByTestId('expert.upgrade.cancel-resubmit')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-14-RESUBMIT');
  });

  test('SCR-13-UNLOCKED: ExpertStudioScreen live articles CRUD, KB approval warning & conflict', async ({
    page,
  }, testInfo) => {
    await injectRoleSession(page, 'PHOTOGRAPHY_EXPERT');
    const validMarkdown =
      'Hướng dẫn kiểm soát nhiệt độ bể ổn nhiệt C-41 sai số 0.2 độ C giúp bảo toàn mật độ âm bản. '.repeat(
        2,
      );
    let articles: Array<{
      id: number;
      title: string;
      category: string;
      content: string | null;
      excerpt: string;
      status: string;
      kbStatus: string;
      inKnowledgeBase: boolean;
      kbRejectionReason: string | null;
      author: { displayName: string; avatarUrl: string | null; expert: boolean };
      createdAt: string;
      updatedAt: string;
      version: number;
      editable: boolean;
    }> = [
      {
        id: 77,
        title: 'Kiểm soát nhiệt độ C-41 chuẩn lab',
        category: 'TUTORIAL',
        content: null,
        excerpt: 'Hướng dẫn kiểm soát nhiệt độ bể ổn nhiệt C-41...',
        status: 'PUBLISHED',
        kbStatus: 'APPROVED',
        inKnowledgeBase: true,
        kbRejectionReason: null,
        author: { displayName: 'Chuyên gia Khôi', avatarUrl: null, expert: true },
        createdAt: '2026-12-18T08:00:00Z',
        updatedAt: '2026-12-18T08:00:00Z',
        version: 1,
        editable: true,
      },
      {
        id: 78,
        title: 'So sánh Kodak Portra 400 và Gold 200',
        category: 'FILM_REVIEW',
        content: null,
        excerpt: 'Đánh giá sắc độ da và vùng highlights ở ISO 400...',
        status: 'PUBLISHED',
        kbStatus: 'REJECTED',
        inKnowledgeBase: false,
        kbRejectionReason: 'Cần thêm ảnh mẫu so sánh 2 stop.',
        author: { displayName: 'Chuyên gia Khôi', avatarUrl: null, expert: true },
        createdAt: '2026-12-18T08:00:00Z',
        updatedAt: '2026-12-18T08:30:00Z',
        version: 1,
        editable: true,
      },
    ];

    await page.route('**/api/v1/orders*', async (route) => {
      await fulfillJson(route, buildPageResponse([]));
    });
    await page.route('**/api/v1/me/expert-articles*', async (route) => {
      await fulfillJson(route, buildPageResponse(articles));
    });
    await page.route('**/api/v1/public/expert-articles/77', async (route) => {
      await fulfillJson(route, { ...articles[0], content: validMarkdown });
    });
    await page.route('**/api/v1/expert-articles', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      const body = route.request().postDataJSON() as {
        title: string;
        category: 'TUTORIAL' | 'FILM_REVIEW' | 'CAMERA_REVIEW' | 'LENS_REVIEW';
        content: string;
      };
      const created = {
        id: 90,
        title: body.title,
        category: body.category,
        content: body.content,
        excerpt: body.content.slice(0, 80),
        status: 'PUBLISHED',
        kbStatus: 'NOT_SUBMITTED',
        inKnowledgeBase: false,
        kbRejectionReason: null,
        author: { displayName: 'Chuyên gia Khôi', avatarUrl: null, expert: true },
        createdAt: '2026-12-18T10:00:00Z',
        updatedAt: '2026-12-18T10:00:00Z',
        version: 0,
        editable: true,
      };
      articles = [created, ...articles];
      await fulfillJson(route, created, 201);
    });
    await page.route('**/api/v1/expert-articles/78/knowledge-base-submission', async (route) => {
      await fulfillProblem(
        route,
        409,
        'ARTICLE_KB_SUBMISSION_INVALID',
        'Bài viết chưa đủ điều kiện gửi duyệt Knowledge Base.',
      );
    });

    await page.goto('/');
    await expect(page.getByTestId('home.open-expert')).toBeVisible();
    await page.getByTestId('home.open-expert').click();
    await expect(page.getByTestId('expert.articles.card.77')).toBeVisible();
    await expect(page.getByTestId('expert.studio.tab.mentorship')).toHaveCount(0);
    await expect(page.getByTestId('expert.studio.tab.workshops')).toHaveCount(0);
    await captureShot(page, testInfo, 'SCR-13-UNLOCKED-ARTICLES');

    await page.getByTestId('expert.articles.create').click();
    await expect(page.getByTestId('expert.articles.editor')).toBeVisible();
    await page.getByTestId('expert.articles.title').fill('Hướng dẫn tráng phim B&W D-76');
    await page.getByTestId('expert.articles.content').fill(validMarkdown);
    await captureShot(
      page,
      testInfo,
      'SCR-13-CREATE-MODAL',
      page.getByTestId('expert.articles.editor'),
    );
    await page.getByTestId('expert.articles.save').click();
    await expect(page.getByTestId('expert.articles.card.90')).toBeVisible();

    await page.getByTestId('expert.articles.edit.77').click();
    await expect(page.getByTestId('expert.articles.kb-warning')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-13-EDIT-KB-WARNING',
      page.getByTestId('expert.articles.kb-warning'),
    );
    await page.getByTestId('expert.articles.cancel').click();

    await page.getByTestId('expert.articles.submit-kb.78').click();
    await expect(page.getByTestId('expert.articles.feedback')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-13-ERR-KB-CONFLICT',
      page.getByTestId('expert.articles.feedback'),
    );
  });

  test('SCR-15 & SCR-16: AI Workspace tab switch, RAG chat + simulation + errors', async ({
    page,
  }, testInfo) => {
    await page.goto('/ai');
    await expect(page.getByTestId('ai.workspace.chat')).toBeVisible();
    await expect(page.getByTestId('ai.screen')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-15-TAB-CHAT');

    await page.getByTestId('ai.workspace.negative').click();
    await expect(page.getByTestId('neg-preview.screen')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-15-TAB-NEGATIVE');

    await page.goto('/ai-advisor');
    await expect(page.getByTestId('ai.chat.composer')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-16-CHAT-BASE');

    await page.getByTestId('ai.chat.history-toggle').click();
    await expect(page.getByTestId('ai.chat.history-panel')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-16-CHAT-HISTORY-OPEN',
      page.getByTestId('ai.chat.history-panel'),
    );
    await page.getByTestId('ai.chat.history-toggle').click();

    await page.getByTestId('ai.chat.input').fill('ngắn');
    await page.getByTestId('ai.chat.send').click();
    await expect(page.getByTestId('ai.chat.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-16-CHAT-ERR-SHORT', page.getByTestId('ai.chat.error'));

    await page.route('**/api/v1/chatbot/questions', async (route) => {
      await fulfillJson(route, {
        sessionId: 777,
        answer: 'Với Kodak Gold 200 ngoài trời nắng nhẹ, giữ ISO 200 và tráng chuẩn C-41.',
        citations: [{ articleId: 12, title: 'Cẩm nang đo sáng phim màu C-41' }],
        fallback: false,
      });
    });
    await page.route('**/api/v1/chatbot/sessions/777/messages*', async (route) => {
      await fulfillJson(
        route,
        buildPageResponse([
          {
            id: 1,
            sender: 'USER',
            content: 'Chụp Kodak Gold 200 nên set ISO bao nhiêu?',
            citations: [],
            createdAt: '2026-12-15T10:00:00Z',
          },
          {
            id: 2,
            sender: 'ASSISTANT',
            content: 'Với Kodak Gold 200 ngoài trời nắng nhẹ, giữ ISO 200 và tráng chuẩn C-41.',
            citations: [{ articleId: 12, title: 'Cẩm nang đo sáng phim màu C-41' }],
            createdAt: '2026-12-15T10:00:02Z',
          },
        ]),
      );
    });
    await page.getByTestId('ai.chat.input').fill('Chụp Kodak Gold 200 nên set ISO bao nhiêu?');
    await page.getByTestId('ai.chat.send').click();
    await expect(page.getByText(/Cẩm nang #12: Cẩm nang đo sáng phim màu C-41/)).toBeVisible();
    await captureShot(page, testInfo, 'SCR-16-CHAT-RESPONSE');

    await page.route('**/api/v1/ai/simulations/film-stocks', async (route) => {
      await fulfillJson(route, [
        {
          filmStockId: 11,
          manufacturer: 'Kodak',
          stockName: 'Portra 400',
          iso: 400,
          monochrome: false,
        },
        {
          filmStockId: 12,
          manufacturer: 'Ilford',
          stockName: 'HP5 Plus',
          iso: 400,
          monochrome: true,
        },
      ]);
    });
    await page.getByTestId('ai.studio.simulation').click();
    await expect(page.getByTestId('ai.simulation.container')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-16-SIM-BASE');

    await page.getByTestId('ai.simulation.submit').click();
    await expect(page.getByTestId('ai.simulation.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-16-SIM-ERR', page.getByTestId('ai.simulation.error'));

    await page.route('**/api/v1/ai/simulations', async (route) => {
      await fulfillJson(route, {
        id: 551,
        filmStockId: 11,
        filmStockName: 'Portra 400',
        formatPreset: '35MM',
        pushPullStops: 0,
        previewUrl: TINY_ALT_PNG_DATA_URI,
        widthPx: 1200,
        heightPx: 800,
        outputSha256: 'simhash123456',
        expiresAt: '2026-12-16T10:00:00Z',
        notice: 'Ảnh giả lập mang tính tham khảo cho Portra 400.',
      });
    });

    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByTestId('ai.simulation.pick-library').click(),
    ]);
    await chooser.setFiles({
      name: 'sample.png',
      mimeType: 'image/png',
      buffer: Buffer.from(TINY_PNG_DATA_URI.split(',')[1] ?? '', 'base64'),
    });
    await page.getByTestId('ai.simulation.submit').click();
    await expect(page.getByTestId('ai.simulation.result')).toBeVisible();
    await page.getByTestId('ai.simulation.pin-compare').click();
    await expect(page.getByRole('button', { name: 'Đang ghim so sánh' })).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-16-SIM-RESULT-PINNED',
      page.getByTestId('ai.simulation.result'),
    );
  });

  test('SCR-17: NegativePreviewScreen archive flow, history, intent, preview + VNPay, print sheet + errors', async ({
    page,
  }, testInfo) => {
    await page.route('**/api/v1/me/archive?*', async (route) => {
      await fulfillJson(
        route,
        buildPageResponse([
          {
            archiveRollId: 88,
            filmRollId: 7001,
            rollSequence: 1,
            serviceOrderId: 401,
            orderCode: 'ORD-2026-0401',
            filmLabId: 101,
            labName: 'Saigon Analog Studio',
            filmStockId: 1,
            filmStockName: 'Kodak Portra 400',
            filmFormatId: 1,
            filmFormatName: '35mm (135)',
            deliveredAt: '2026-12-15T10:05:00Z',
            previewCount: 2,
            coverPreviewUrl: TINY_PNG_DATA_URI,
          },
        ]),
      );
    });
    await page.route('**/api/v1/me/archive/rolls/88', async (route) => {
      await fulfillJson(route, MOCK_ARCHIVE_ROLL_DETAIL);
    });
    await page.route('**/api/v1/ai/negative-previews/sessions?*', async (route) => {
      await fulfillJson(
        route,
        buildPageResponse([
          {
            id: 301,
            sessionCode: 'NPS-2026-0301',
            sourceType: 'ARCHIVE_SCAN_FILE',
            detectedBaseType: 'C41_COLOR_NEGATIVE',
            status: 'READY',
            regenerationCount: 1,
            maxRegenerations: 3,
            downloadUnlockType: 'LOCKED',
            previewWatermarkedUrl: TINY_ALT_PNG_DATA_URI,
            expiresAt: '2026-12-16T12:00:00Z',
            createdAt: '2026-12-15T12:00:00Z',
            updatedAt: '2026-12-15T12:02:00Z',
          },
        ]),
      );
    });
    await page.route('**/api/v1/public/print-sizes', async (route) => {
      await fulfillJson(route, [
        {
          id: 1,
          code: '10X15',
          displayName: '10x15 cm (4R)',
          description: null,
          widthMm: 102,
          heightMm: 152,
          status: 'ACTIVE',
        },
      ]);
    });
    await page.route('**/api/v1/public/film-labs/101/print-prices', async (route) => {
      await fulfillJson(route, [
        { id: 1, printSizeId: 1, minQuantity: 1, unitPriceVnd: 6000 },
      ]);
    });

    await page.goto('/negative-preview');
    await expect(page.getByTestId('neg-preview.screen')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-17-STEP1-SOURCE');

    await page.getByTestId('neg-preview.history-toggle').click();
    await expect(page.getByTestId('neg-preview.history.301')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-17-HISTORY-OPEN',
      page.getByTestId('neg-preview.history.301'),
    );
    await page.getByTestId('neg-preview.history-toggle').click();

    await page.getByTestId('neg-preview.pick-archive').click();
    await expect(page.getByTestId('neg-preview.archive-roll.88')).toBeVisible();
    await page.getByTestId('neg-preview.archive-roll.88').click();
    await expect(page.getByTestId('neg-preview.archive-frame.9001')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-17-ARCHIVE-PICKER',
      page.getByTestId('neg-preview.archive-frame.9001'),
    );
    await page.getByTestId('neg-preview.archive-frame.9001').click();

    await page.route('**/api/v1/ai/negative-previews/sessions', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      await fulfillProblem(
        route,
        422,
        'NEGATIVE_FORMAT_UNSUPPORTED',
        'Ảnh nguồn chưa đạt độ phân giải tối thiểu để đảo âm bản.',
      );
    });
    await page.getByTestId('neg-preview.upload').click();
    await expect(page.getByTestId('neg-preview.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-17-STEP1-ERR', page.getByTestId('neg-preview.error'));

    await page.unroute('**/api/v1/ai/negative-previews/sessions');
    await page.route('**/api/v1/ai/negative-previews/sessions', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      await fulfillJson(route, MOCK_NEG_PREVIEW_SESSION_AWAITING);
    });
    await page.getByTestId('neg-preview.upload').click();
    await expect(page.getByTestId('neg-preview.intent-input')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-17-STEP2-INTENT');

    await page.getByTestId('neg-preview.intent-input').fill('ab');
    await page.getByTestId('neg-preview.generate').click();
    await expect(page.getByTestId('neg-preview.error')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-17-STEP2-ERR-SHORT', page.getByTestId('neg-preview.error'));

    await page.route('**/api/v1/ai/negative-previews/sessions/301/generate', async (route) => {
      await fulfillJson(route, MOCK_NEG_PREVIEW_SESSION_READY);
    });
    await page.getByTestId('neg-preview.chip.WARM_PORTRA').click();
    await page.getByTestId('neg-preview.generate').click();
    await expect(page.getByTestId('neg-preview.compare-toggle')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-17-STEP3-PREVIEW');

    await page.route('**/api/v1/ai/negative-previews/sessions/301/unlock-download', async (route) => {
      await fulfillJson(route, {
        sessionId: 301,
        downloadUnlockType: 'LOCKED',
        unlocked: false,
        paymentUrl: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?vnp_Amount=1500000',
        unlockFeeVnd: 15000,
        remainingDailyFreeQuota: 0,
      });
    });
    await page.getByTestId('neg-preview.unlock-download').click();
    await expect(page.getByTestId('vnpay.close')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-17-STEP3-VNPAY-MODAL');
    await page.getByTestId('vnpay.close').click();

    await page.getByTestId('neg-preview.open-print').click();
    await expect(page.getByTestId('neg-preview.print-lab')).toBeVisible();
    await captureShot(page, testInfo, 'SCR-17-STEP4-PRINT-SHEET');

    await page.getByTestId('neg-preview.print-handover.PICKUP').click();
    await expect(page.getByTestId('neg-preview.print-address')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-17-STEP4-PRINT-PICKUP',
      page.getByTestId('neg-preview.print-address'),
    );

    await page.getByTestId('neg-preview.print-address').fill('12 Lê Lợi');
    await page.getByTestId('neg-preview.print-district').fill('Quận 1');
    await page.getByTestId('neg-preview.print-province').fill('TP.HCM');
    await page.getByTestId('neg-preview.print-phone').fill('123');
    await page.getByTestId('neg-preview.print-submit').click();
    await expect(page.getByTestId('neg-preview.print.error')).toBeVisible();
    await captureShot(
      page,
      testInfo,
      'SCR-17-STEP4-PRINT-ERR',
      page.getByTestId('neg-preview.print.error'),
    );
  });
});
