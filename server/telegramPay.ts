import crypto from 'crypto';

export interface TelegramPreCheckoutQuery {
  id: string;
  from: { id: number; username?: string };
  currency: string;
  total_amount: number;
  invoice_payload: string;
}

export interface TelegramSuccessfulPayment {
  currency: string;
  total_amount: number;
  invoice_payload: string;
  telegram_payment_charge_id: string;
  provider_payment_charge_id?: string;
}

export interface TelegramUpdate {
  update_id: number;
  pre_checkout_query?: TelegramPreCheckoutQuery;
  message?: {
    message_id: number;
    chat?: { id: number; type?: string };
    from?: { id: number; username?: string };
    text?: string;
    successful_payment?: TelegramSuccessfulPayment;
  };
}

export interface TelegramPaymentHandlers {
  validatePreCheckout: (input: {
    invoiceId: string;
    totalAmount: number;
    fromUserId: number;
  }) => { ok: boolean; error?: string };
  fulfillSuccessfulPayment: (input: {
    invoiceId: string;
    telegramPaymentChargeId: string;
    totalAmount: number;
    fromUserId?: number;
  }) => boolean;
}

function getBotToken(): string | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  return token && token.length > 0 ? token : null;
}

export function isTelegramStarsConfigured(): boolean {
  return getBotToken() !== null;
}

export function getWebhookSecretToken(): string | null {
  const explicit = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (explicit) return explicit;
  const token = getBotToken();
  if (!token) return null;
  return crypto
    .createHmac('sha256', token)
    .update('lowrisk_telegram_webhook_secret_v1')
    .digest('hex')
    .slice(0, 48);
}

export function verifyWebhookSecretHeader(headerValue: unknown): boolean {
  const expected = getWebhookSecretToken();
  if (!expected || typeof headerValue !== 'string') return false;
  const a = Buffer.from(headerValue);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function callTelegramBotApi<T = unknown>(
  method: string,
  payload: Record<string, unknown>,
): Promise<{ ok: boolean; result?: T; description?: string }> {
  const token = getBotToken();
  if (!token) {
    return { ok: false, description: 'TELEGRAM_BOT_TOKEN не настроен на сервере' };
  }
  const url = `https://api.telegram.org/bot${token}/${method}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as { ok?: boolean; result?: T; description?: string };
  return {
    ok: Boolean(data?.ok),
    result: data?.result,
    description: data?.description,
  };
}

export async function createStarsInvoiceLink(params: {
  invoiceId: string;
  stars: number;
  chips: number;
}): Promise<{ ok: true; invoiceUrl: string } | { ok: false; error: string }> {
  if (!isTelegramStarsConfigured()) {
    return {
      ok: false,
      error: 'На сервере не задан TELEGRAM_BOT_TOKEN для выставления счёта Telegram Stars.',
    };
  }

  try {
    const chipsText = params.chips.toLocaleString('ru-RU');
    const res = await callTelegramBotApi<string>('createInvoiceLink', {
      title: `Пополнение ${chipsText} фишек`,
      description: `Пакет игровых фишек LowRisk (${params.stars} ⭐ → +${chipsText} фишек)`,
      payload: params.invoiceId,
      provider_token: '',
      currency: 'XTR',
      prices: [
        {
          label: `${chipsText} фишек LowRisk`,
          amount: params.stars,
        },
      ],
    });

    if (!res.ok || typeof res.result !== 'string' || !res.result.startsWith('https://')) {
      return {
        ok: false,
        error: res.description ?? 'Telegram Bot API не вернул ссылку на оплату',
      };
    }

    return { ok: true, invoiceUrl: res.result };
  } catch {
    return {
      ok: false,
      error: 'Не удалось связаться с Telegram Bot API для создания счёта',
    };
  }
}

export async function handleTelegramUpdate(
  update: TelegramUpdate,
  handlers: TelegramPaymentHandlers,
): Promise<void> {
  if (update.pre_checkout_query) {
    const query = update.pre_checkout_query;
    if (query.currency !== 'XTR') {
      await callTelegramBotApi('answerPreCheckoutQuery', {
        pre_checkout_query_id: query.id,
        ok: false,
        error_message: 'Поддерживается только оплата Telegram Stars (XTR).',
      });
      return;
    }

    const validation = handlers.validatePreCheckout({
      invoiceId: query.invoice_payload,
      totalAmount: query.total_amount,
      fromUserId: query.from.id,
    });

    await callTelegramBotApi('answerPreCheckoutQuery', {
      pre_checkout_query_id: query.id,
      ok: validation.ok,
      ...(validation.ok
        ? {}
        : { error_message: validation.error ?? 'Счёт не найден или устарел. Попробуйте снова.' }),
    });
    return;
  }

  const payment = update.message?.successful_payment;
  if (payment && payment.currency === 'XTR') {
    handlers.fulfillSuccessfulPayment({
      invoiceId: payment.invoice_payload,
      telegramPaymentChargeId: payment.telegram_payment_charge_id,
      totalAmount: payment.total_amount,
      fromUserId: update.message?.from?.id,
    });
    return;
  }

  const text = update.message?.text?.trim();
  const chatId = update.message?.chat?.id;
  if (text && chatId && text.startsWith('/start')) {
    const appUrl = resolvePublicAppUrl();
    if (!appUrl) return;
    const rawParam = text.split(/\s+/)[1] ?? '';
    const safeParam = /^[A-Za-z0-9_-]{1,64}$/.test(rawParam) ? rawParam : '';
    let launchUrl = appUrl;
    if (safeParam.startsWith('ref_')) {
      launchUrl = `${appUrl}?ref=${encodeURIComponent(safeParam.slice(4))}`;
    } else if (safeParam.startsWith('room_')) {
      launchUrl = `${appUrl}?room=${encodeURIComponent(safeParam.slice(5))}`;
    }

    await callTelegramBotApi('sendMessage', {
      chat_id: chatId,
      text: 'Добро пожаловать в LowRisk!\nНажмите кнопку ниже, чтобы открыть игровой клуб.',
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: '🎮 Открыть LowRisk',
              web_app: { url: launchUrl },
            },
          ],
        ],
      },
    });
  }
}

function resolvePublicAppUrl(): string | null {
  const candidates = [
    process.env.TELEGRAM_WEBAPP_URL,
    process.env.RENDER_EXTERNAL_URL,
    process.env.NODE_ENV === 'production' ? process.env.APP_URL : undefined,
  ];
  for (const raw of candidates) {
    const trimmed = raw?.trim().replace(/\/+$/, '');
    if (
      trimmed &&
      trimmed.startsWith('https://') &&
      !trimmed.includes('localhost') &&
      !trimmed.includes('127.0.0.1') &&
      trimmed !== 'MY_APP_URL'
    ) {
      return trimmed;
    }
  }
  return null;
}

function resolvePublicWebhookUrl(): string | null {
  const explicitWebhook = process.env.TELEGRAM_WEBHOOK_URL?.trim().replace(/\/+$/, '');
  if (
    explicitWebhook &&
    explicitWebhook.startsWith('https://') &&
    !explicitWebhook.includes('localhost') &&
    !explicitWebhook.includes('127.0.0.1')
  ) {
    return explicitWebhook.endsWith('/api/telegram/webhook')
      ? explicitWebhook
      : `${explicitWebhook}/api/telegram/webhook`;
  }
  const appUrl = resolvePublicAppUrl();
  return appUrl ? `${appUrl}/api/telegram/webhook` : null;
}

let pollingStarted = false;

async function startPollingLoop(handlers: TelegramPaymentHandlers): Promise<void> {
  if (pollingStarted) return;
  pollingStarted = true;
  let offset = 0;

  while (isTelegramStarsConfigured()) {
    try {
      const res = await callTelegramBotApi<TelegramUpdate[]>('getUpdates', {
        offset,
        timeout: 25,
        allowed_updates: ['pre_checkout_query', 'message'],
      });
      if (res.ok && Array.isArray(res.result)) {
        for (const update of res.result) {
          offset = Math.max(offset, update.update_id + 1);
          await handleTelegramUpdate(update, handlers);
        }
      } else {
        await new Promise((r) => setTimeout(r, 3000));
      }
    } catch {
      await new Promise((r) => setTimeout(r, 4000));
    }
  }
}

export async function startTelegramBotTransport(handlers: TelegramPaymentHandlers): Promise<void> {
  if (!isTelegramStarsConfigured()) return;

  const appUrl = resolvePublicAppUrl();
  if (appUrl) {
    try {
      const menuRes = await callTelegramBotApi('setChatMenuButton', {
        menu_button: {
          type: 'web_app',
          text: 'Открыть',
          web_app: { url: appUrl },
        },
      });
      if (menuRes.ok) {
        console.log(`Telegram Menu Button configured: ${appUrl}`);
      }
    } catch {
      // ignore menu button setup failures
    }
  }

  const webhookUrl = resolvePublicWebhookUrl();
  const secretToken = getWebhookSecretToken();

  if (webhookUrl && secretToken) {
    try {
      const res = await callTelegramBotApi('setWebhook', {
        url: webhookUrl,
        secret_token: secretToken,
        allowed_updates: ['pre_checkout_query', 'message'],
      });
      if (res.ok) {
        console.log(`Telegram Stars webhook registered: ${webhookUrl}`);
        return;
      }
    } catch {
      // fall back to polling if webhook registration fails
    }
  }

  try {
    await callTelegramBotApi('deleteWebhook', { drop_pending_updates: false });
  } catch {
    // ignore
  }
  console.log('Telegram Stars polling transport active');
  void startPollingLoop(handlers);
}
