import crypto from 'crypto';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { createInMemoryDatabase } from '../src/config/database';
import { createAuthService } from '../src/modules/auth/services/auth.service';
import { createTokenService } from '../src/modules/auth/services/token.service';
import { generateUniqueBusinessSlug, slugifyBusinessName } from '../src/modules/storefront/slug.utils';
import type {
  CustomerTrialRecord,
  PublicOfferingDto,
  StoreBusinessRow,
  StorefrontRepository,
} from '../src/modules/storefront/storefront.repository';
import { createStorefrontService } from '../src/modules/storefront/storefront.service';

function createFakeStorefrontRepo() {
  const businesses = new Map<string, StoreBusinessRow>();
  const offerings = new Map<string, { businessId: string; status: string; dto: PublicOfferingDto }>();
  const contacts: Array<{ businessId: string; email: string; fullName: string; message: string }> = [];
  const links = new Set<string>();
  const trials: Array<{ businessId: string; customerUserId: string; record: CustomerTrialRecord }> = [];

  const repo: StorefrontRepository = {
    async findBusinessBySlug(slug) {
      const target = slug.trim().toLowerCase();
      return [...businesses.values()].find((b) => b.slug.toLowerCase() === target) ?? null;
    },

    async listPublicOfferings(businessId, options) {
      const matching = [...offerings.values()]
        .filter((o) => {
          if (o.businessId !== businessId) return false;
          if (o.status !== 'ACTIVE') return false;
          if (!options.types.includes(o.dto.type)) return false;
          if (options.category && (o.dto.category ?? '').toLowerCase() !== options.category.toLowerCase()) {
            return false;
          }
          if (options.search) {
            const needle = options.search.toLowerCase();
            const hay = `${o.dto.name} ${o.dto.description} ${o.dto.category ?? ''}`.toLowerCase();
            if (!hay.includes(needle)) return false;
          }
          return true;
        })
        .map((o) => o.dto);

      const categories = [
        ...new Set(matching.map((m) => m.category).filter((c): c is string => Boolean(c))),
      ].sort();
      const page = options.page ?? 1;
      const limit = options.limit ?? 50;
      const start = (page - 1) * limit;
      return {
        total: matching.length,
        items: matching.slice(start, start + limit),
        categories,
      };
    },

    async findPublicOfferingById(businessId, offeringId) {
      const found = offerings.get(offeringId);
      if (!found || found.businessId !== businessId || found.status !== 'ACTIVE') return null;
      return found.dto;
    },

    async createContactSubmission(data) {
      contacts.push({
        businessId: data.businessId,
        email: data.email,
        fullName: data.fullName,
        message: data.message,
      });
      return { id: crypto.randomUUID(), createdAt: new Date().toISOString() };
    },

    async assertCapacity() {},

    async linkBusinessCustomer(businessId, userId) {
      links.add(`${businessId}:${userId}`);
    },

    async findTrial(businessId, customerUserId, offeringId) {
      return (
        trials.find(
          (t) =>
            t.businessId === businessId &&
            t.customerUserId === customerUserId &&
            t.record.offeringId === offeringId,
        )?.record ?? null
      );
    },

    async createTrial(data) {
      const record: CustomerTrialRecord = {
        id: crypto.randomUUID(),
        offeringId: data.offeringId,
        offeringName: data.offeringName,
        trialDays: data.trialDays,
        startedAt: data.startedAt.toISOString(),
        endsAt: data.endsAt.toISOString(),
        status: 'ACTIVE',
      };
      trials.push({ businessId: data.businessId, customerUserId: data.customerUserId, record });
      return record;
    },

    async listCustomerTrials(businessId, customerUserId) {
      return trials
        .filter((t) => t.businessId === businessId && t.customerUserId === customerUserId)
        .map((t) => t.record);
    },
  };

  return { repo, businesses, offerings, contacts, links, trials };
}

describe('storefront slugs and in-memory adapter', () => {
  it('slugifies business names cleanly and deduplicates collisions', async () => {
    expect(slugifyBusinessName('Acme Cloud Pvt. Ltd.')).toBe('acme-cloud-pvt-ltd');
    expect(slugifyBusinessName('   ***   ')).toBe('business');

    const taken = new Set(['acme-cloud', 'acme-cloud-2']);
    const unique = await generateUniqueBusinessSlug('Acme Cloud', async (s) => taken.has(s));
    expect(unique).toBe('acme-cloud-3');
  });

  it('auto-generates slug on business.create and supports findBySlug', async () => {
    const db = createInMemoryDatabase();
    const created = await db.business.create({
      data: {
        name: 'Huptech Private Ltd',
        email: 'hi@huptech.test',
        phone: '+91 9876543210',
        businessType: 'PRIVATE_LIMITED',
        country: 'India',
        state: 'Gujarat',
        city: 'Nadiad',
        address: 'Main Road',
      },
    });
    expect(created.slug).toBe('huptech-private-ltd');
    expect(created.isPublicWebsiteEnabled).toBe(true);

    const found = await db.business.findBySlug('HUPTECH-PRIVATE-LTD');
    expect(found?.id).toBe(created.id);
  });
});

describe('public storefront API', () => {
  let db: ReturnType<typeof createInMemoryDatabase>;
  let store: ReturnType<typeof createFakeStorefrontRepo>;
  let app: ReturnType<typeof createApp>;
  let tokenService: ReturnType<typeof createTokenService>;

  const bizA: StoreBusinessRow = {
    id: crypto.randomUUID(),
    slug: 'alpha-tech',
    name: 'Alpha Tech',
    email: 'hello@alpha.test',
    phone: '+91 90000 11111',
    businessType: 'PRIVATE_LIMITED',
    country: 'India',
    state: 'Gujarat',
    city: 'Surat',
    address: 'Ring Road',
    status: 'ACTIVE',
    isPublicWebsiteEnabled: true,
    logoUrl: null,
    bannerUrl: null,
    tagline: 'Modern Alpha Solutions',
    description: 'Alpha Tech builds dependable software.',
    mission: 'Simplify workflows.',
    vision: 'Trusted globally.',
    workingHours: 'Mon–Fri, 9:00 AM – 6:00 PM',
    socialLinks: { website: 'https://alpha.test' },
    whyChooseUs: [{ title: 'Fast Support', description: 'Same-day replies.' }],
  };

  const bizB: StoreBusinessRow = {
    ...bizA,
    id: crypto.randomUUID(),
    slug: 'beta-corp',
    name: 'Beta Corp',
    email: 'hello@beta.test',
  };

  const trialAId = crypto.randomUUID();
  const planAId = crypto.randomUUID();
  const hiddenAId = crypto.randomUUID();
  const oneTimeBId = crypto.randomUUID();

  beforeEach(() => {
    db = createInMemoryDatabase();
    tokenService = createTokenService(db);
    const authService = createAuthService(db, undefined, tokenService);
    store = createFakeStorefrontRepo();
    store.businesses.set(bizA.id, { ...bizA });
    store.businesses.set(bizB.id, { ...bizB });

    store.offerings.set(trialAId, {
      businessId: bizA.id,
      status: 'ACTIVE',
      dto: {
        id: trialAId,
        type: 'FREE_TRIAL',
        name: 'Alpha Starter Trial',
        description: 'Try all core features for 14 days.',
        category: 'Software',
        features: ['Analytics', 'Email support'],
        imageUrl: null,
        price: null,
        currency: 'INR',
        billingIntervalUnit: null,
        billingIntervalCount: null,
        trialDurationDays: 14,
        availableFrom: null,
        availableUntil: null,
        accessType: null,
        accessDurationDays: null,
        updatedAt: new Date().toISOString(),
      },
    });
    store.offerings.set(planAId, {
      businessId: bizA.id,
      status: 'ACTIVE',
      dto: {
        id: planAId,
        type: 'SUBSCRIPTION',
        name: 'Pro Monthly',
        description: 'Monthly recurring plan.',
        category: null,
        features: ['Unlimited users'],
        imageUrl: null,
        price: 999,
        currency: 'INR',
        billingIntervalUnit: 'MONTH',
        billingIntervalCount: 1,
        trialDurationDays: null,
        availableFrom: null,
        availableUntil: null,
        accessType: null,
        accessDurationDays: null,
        updatedAt: new Date().toISOString(),
      },
    });
    store.offerings.set(hiddenAId, {
      businessId: bizA.id,
      status: 'INACTIVE',
      dto: {
        id: hiddenAId,
        type: 'ONE_TIME',
        name: 'Draft Offering',
        description: 'Should never appear publicly.',
        category: 'Draft',
        features: [],
        imageUrl: null,
        price: 5000,
        currency: 'INR',
        billingIntervalUnit: null,
        billingIntervalCount: null,
        trialDurationDays: null,
        availableFrom: null,
        availableUntil: null,
        accessType: 'LIFETIME',
        accessDurationDays: null,
        updatedAt: new Date().toISOString(),
      },
    });
    store.offerings.set(oneTimeBId, {
      businessId: bizB.id,
      status: 'ACTIVE',
      dto: {
        id: oneTimeBId,
        type: 'ONE_TIME',
        name: 'Beta Audit Pack',
        description: 'Belongs to Beta Corp only.',
        category: 'Consulting',
        features: ['Full report'],
        imageUrl: null,
        price: 2500,
        currency: 'INR',
        billingIntervalUnit: null,
        billingIntervalCount: null,
        trialDurationDays: null,
        availableFrom: null,
        availableUntil: null,
        accessType: 'SERVICE_DELIVERY',
        accessDurationDays: null,
        updatedAt: new Date().toISOString(),
      },
    });

    const storefrontService = createStorefrontService(store.repo, authService);
    app = createApp({ database: db, storefrontService });
  });

  it('returns public business profile without leaking internal id or gstin', async () => {
    const res = await request(app).get('/api/v1/store/alpha-tech').expect(200);
    expect(res.body.data.business.name).toBe('Alpha Tech');
    expect(res.body.data.business.id).toBeUndefined();
    expect(res.body.data.business.gstin).toBeUndefined();
    expect(res.body.data.featuredServices.map((s: PublicOfferingDto) => s.id)).toEqual([trialAId]);
    expect(res.body.data.featuredPlans.map((p: PublicOfferingDto) => p.id)).toEqual([planAId]);
  });

  it('returns 404 for unknown slug and 403 when inactive or disabled', async () => {
    await request(app).get('/api/v1/store/does-not-exist').expect(404);

    store.businesses.set(bizB.id, { ...bizB, isPublicWebsiteEnabled: false });
    await request(app).get('/api/v1/store/beta-corp').expect(403);

    store.businesses.set(bizB.id, { ...bizB, isPublicWebsiteEnabled: true, status: 'SUSPENDED' });
    await request(app).get('/api/v1/store/beta-corp').expect(403);
  });

  it('prevents cross-business offering leakage and hides inactive offerings', async () => {
    const pricing = await request(app).get('/api/v1/store/alpha-tech/pricing').expect(200);
    expect(pricing.body.data.freeTrials).toHaveLength(1);
    expect(pricing.body.data.subscriptionPlans).toHaveLength(1);
    expect(pricing.body.data.oneTimeOfferings).toHaveLength(0);

    await request(app).get(`/api/v1/store/alpha-tech/services/${hiddenAId}`).expect(404);
    await request(app).get(`/api/v1/store/alpha-tech/services/${oneTimeBId}`).expect(404);
  });

  it('validates contact form, scopes to business, and silently drops honeypot spam', async () => {
    await request(app)
      .post('/api/v1/store/alpha-tech/contact')
      .send({ fullName: 'A', email: 'bad', message: 'short' })
      .expect(422);

    await request(app)
      .post('/api/v1/store/alpha-tech/contact')
      .send({
        fullName: 'Spam Bot',
        email: 'bot@spam.test',
        message: 'Buy cheap links now from this bot message!',
        website: 'https://spam.example',
      })
      .expect(201);
    expect(store.contacts).toHaveLength(0);

    await request(app)
      .post('/api/v1/store/alpha-tech/contact')
      .send({
        fullName: 'Priya Patel',
        email: 'priya@customer.test',
        message: 'Interested in learning more about Alpha Tech.',
      })
      .expect(201);
    expect(store.contacts).toHaveLength(1);
    expect(store.contacts[0].businessId).toBe(bizA.id);
  });

  it('registers customer, blocks admin/business roles, and enforces single 14-day free trial', async () => {
    const reg = await request(app)
      .post('/api/v1/store/alpha-tech/auth/register')
      .send({
        fullName: 'Rohan Mehta',
        email: 'rohan@customer.test',
        phoneNumber: '+91 9876543210',
        password: 'StrongPassword@1',
        confirmPassword: 'StrongPassword@1',
        acceptTerms: true,
        acceptPrivacyPolicy: true,
      })
      .expect(201);

    const customerToken = reg.body.data.accessToken as string;
    const customerId = reg.body.data.user.id as string;
    expect(reg.body.data.user.accountType).toBe('CUSTOMER');
    expect(store.links.has(`${bizA.id}:${customerId}`)).toBe(true);

    // Business admin token cannot activate a customer free trial
    const bizToken = tokenService.signAccessToken({
      sub: crypto.randomUUID(),
      email: 'owner@alpha.test',
      accountType: 'BUSINESS',
      role: 'BUSINESS_OWNER',
      businessId: bizA.id,
    });
    await request(app)
      .post(`/api/v1/store/alpha-tech/offerings/${trialAId}/start-trial`)
      .set('Authorization', `Bearer ${bizToken}`)
      .expect(403);

    // Non-trial offering rejected
    await request(app)
      .post(`/api/v1/store/alpha-tech/offerings/${planAId}/start-trial`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(400);

    // Valid 14-day trial activation succeeds
    const started = await request(app)
      .post(`/api/v1/store/alpha-tech/offerings/${trialAId}/start-trial`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(201);
    expect(started.body.data.trial.trialDays).toBe(14);
    expect(started.body.data.trial.status).toBe('ACTIVE');

    // Duplicate activation rejected
    await request(app)
      .post(`/api/v1/store/alpha-tech/offerings/${trialAId}/start-trial`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(409);

    const myTrials = await request(app)
      .get('/api/v1/store/alpha-tech/my-trials')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect(myTrials.body.data.trials).toHaveLength(1);
  });
});
