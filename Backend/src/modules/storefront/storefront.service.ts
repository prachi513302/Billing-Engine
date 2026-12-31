import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/app-error';
import {
  buildNotificationEmailHtml,
  escapeHtml,
  trySendEmail,
} from '../../services/email.service';
import type { AuthService } from '../auth/services/auth.service';
import type { AuthenticatedContext, RequestMeta } from '../auth/types/auth.types';
import { TRIAL_DAYS } from '../offerings/offerings.validator';
import type {
  SocialLinks,
  StoreBusinessRow,
  StorefrontRepository,
  WhyChooseUsItem,
} from './storefront.repository';
import type {
  ContactSubmissionInput,
  ListServicesQuery,
  StoreCustomerRegisterInput,
} from './storefront.validator';

export interface PublicBusinessProfileDto {
  slug: string;
  name: string;
  email: string;
  phone: string;
  businessType: string;
  country: string;
  state: string;
  city: string;
  address: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  tagline: string | null;
  description: string | null;
  mission: string | null;
  vision: string | null;
  workingHours: string | null;
  socialLinks: SocialLinks;
  whyChooseUs: WhyChooseUsItem[];
}

function toPublicBusinessProfile(row: StoreBusinessRow): PublicBusinessProfileDto {
  return {
    slug: row.slug,
    name: row.name,
    email: row.email,
    phone: row.phone,
    businessType: row.businessType,
    country: row.country,
    state: row.state,
    city: row.city,
    address: row.address,
    logoUrl: row.logoUrl,
    bannerUrl: row.bannerUrl,
    tagline: row.tagline,
    description: row.description,
    mission: row.mission,
    vision: row.vision,
    workingHours: row.workingHours,
    socialLinks: row.socialLinks,
    whyChooseUs: row.whyChooseUs,
  };
}

export interface DirectoryCompanyDto {
  slug: string;
  name: string;
  city: string;
  logoUrl: string | null;
  tagline: string | null;
  plans: Array<{
    id: string;
    name: string;
    category: string | null;
    type: 'FREE_TRIAL' | 'SUBSCRIPTION' | 'ONE_TIME';
    price: number | null;
    billingIntervalUnit: 'MONTH' | 'YEAR' | null;
    billingIntervalCount: number | null;
  }>;
}

const pgCode = (err: unknown) => (err as { code?: string } | null)?.code;

export function createStorefrontService(
  repository: StorefrontRepository,
  authService: AuthService,
) {
  async function resolveAvailableBusiness(slug: string): Promise<StoreBusinessRow> {
    const business = await repository.findBusinessBySlug(slug);
    if (!business) {
      throw new NotFoundError('This business website could not be found.', 'BUSINESS_NOT_FOUND');
    }
    if (business.status !== 'ACTIVE' || !business.isPublicWebsiteEnabled) {
      throw new ForbiddenError(
        'This business website is currently unavailable.',
        'STOREFRONT_UNAVAILABLE',
      );
    }
    return business;
  }

  async function getHome(slug: string) {
    const business = await resolveAvailableBusiness(slug);
    const [servicesRes, plansRes, oneTimeRes] = await Promise.all([
      repository.listPublicOfferings(business.id, {
        types: ['FREE_TRIAL', 'ONE_TIME'],
        page: 1,
        limit: 6,
      }),
      repository.listPublicOfferings(business.id, {
        types: ['SUBSCRIPTION'],
        page: 1,
        limit: 3,
      }),
      repository.listPublicOfferings(business.id, {
        types: ['ONE_TIME'],
        page: 1,
        limit: 1,
      }),
    ]);

    const freeTrialCount = servicesRes.items.filter((i) => i.type === 'FREE_TRIAL').length;

    return {
      business: toPublicBusinessProfile(business),
      featuredServices: servicesRes.items,
      featuredPlans: plansRes.items,
      availability: {
        hasServices: servicesRes.total > 0,
        hasFreeTrials: freeTrialCount > 0,
        hasSubscriptions: plansRes.total > 0,
        hasOneTimeOfferings: oneTimeRes.total > 0,
      },
    };
  }

  async function listServices(slug: string, query: ListServicesQuery) {
    const business = await resolveAvailableBusiness(slug);
    const types =
      query.type === 'FREE_TRIAL'
        ? (['FREE_TRIAL'] as const)
        : query.type === 'ONE_TIME'
          ? (['ONE_TIME'] as const)
          : (['FREE_TRIAL', 'ONE_TIME'] as const);

    const { total, items, categories } = await repository.listPublicOfferings(business.id, {
      types: [...types],
      search: query.search,
      category: query.category,
      page: query.page,
      limit: query.limit,
    });

    return {
      business: toPublicBusinessProfile(business),
      items,
      categories,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async function getOfferingDetail(slug: string, offeringId: string) {
    const business = await resolveAvailableBusiness(slug);
    const offering = await repository.findPublicOfferingById(business.id, offeringId);
    if (!offering) {
      throw new NotFoundError(
        'This product, service, or plan is not available.',
        'OFFERING_NOT_FOUND',
      );
    }
    return {
      business: toPublicBusinessProfile(business),
      offering,
    };
  }

  async function getPricing(slug: string) {
    const business = await resolveAvailableBusiness(slug);
    const [freeTrials, subscriptionPlans, oneTimeOfferings] = await Promise.all([
      repository.listPublicOfferings(business.id, { types: ['FREE_TRIAL'], page: 1, limit: 50 }),
      repository.listPublicOfferings(business.id, { types: ['SUBSCRIPTION'], page: 1, limit: 50 }),
      repository.listPublicOfferings(business.id, { types: ['ONE_TIME'], page: 1, limit: 50 }),
    ]);

    return {
      business: toPublicBusinessProfile(business),
      freeTrials: freeTrials.items,
      subscriptionPlans: subscriptionPlans.items,
      oneTimeOfferings: oneTimeOfferings.items,
    };
  }

  async function submitContact(
    slug: string,
    input: ContactSubmissionInput,
    meta: RequestMeta,
  ) {
    const business = await resolveAvailableBusiness(slug);

    // Honeypot check: silently accept spam bot payloads without persisting or emailing.
    if (input.website && input.website.trim().length > 0) {
      return {
        received: true,
        businessName: business.name,
      };
    }

    const saved = await repository.createContactSubmission({
      businessId: business.id,
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      subject: input.subject,
      message: input.message,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    // Best-effort non-blocking email notification to the business
    if (business.email) {
      const html = buildNotificationEmailHtml({
        title: `New Customer Inquiry — ${business.name}`,
        greeting: `Hello ${business.name} Team,`,
        bodyText: [
          `You received a new inquiry from your public website.`,
          '',
          `Name: ${input.fullName}`,
          `Email: ${input.email}`,
          ...(input.phone ? [`Phone: ${input.phone}`] : []),
          ...(input.subject ? [`Subject: ${input.subject}`] : []),
          '',
          'Message:',
          input.message,
        ].join('\n'),
        footerText: `Submitted via the ${escapeHtml(business.name)} public website on BillSphere.`,
      });
      void trySendEmail({
        to: business.email,
        toName: business.name,
        subject: input.subject
          ? `New Inquiry: ${input.subject}`
          : `New Customer Inquiry from ${input.fullName}`,
        html,
      });
    }

    return {
      received: true,
      submissionId: saved.id,
      submittedAt: saved.createdAt,
      businessName: business.name,
    };
  }

  async function registerCustomer(
    slug: string,
    input: StoreCustomerRegisterInput,
    meta: RequestMeta,
  ) {
    const business = await resolveAvailableBusiness(slug);

    // Checked before the account exists, so a full business leaves nothing behind.
    await repository.assertCapacity(business.id, null);

    const registeredUser = await authService.registerCustomer({
      fullName: input.fullName,
      email: input.email,
      phoneNumber: input.phoneNumber,
      country: input.country,
      pincode: input.pincode,
      password: input.password,
      confirmPassword: input.confirmPassword,
      acceptTerms: input.acceptTerms,
      acceptPrivacyPolicy: input.acceptPrivacyPolicy,
    });

    await repository.linkBusinessCustomer(business.id, registeredUser.id);

    const session = await authService.login(
      {
        email: input.email,
        password: input.password,
        rememberMe: true,
      },
      meta,
    );

    return {
      business: toPublicBusinessProfile(business),
      session,
    };
  }

  async function startFreeTrial(
    slug: string,
    offeringId: string,
    auth: AuthenticatedContext,
  ) {
    if (auth.accountType !== 'CUSTOMER' || auth.role !== 'CUSTOMER') {
      throw new ForbiddenError(
        'Please sign in with a customer account to start a free trial.',
        'CUSTOMER_ACCOUNT_REQUIRED',
      );
    }

    const business = await resolveAvailableBusiness(slug);
    const offering = await repository.findPublicOfferingById(business.id, offeringId);
    if (!offering) {
      throw new NotFoundError(
        'The selected free trial offering is not available.',
        'OFFERING_NOT_FOUND',
      );
    }
    if (offering.type !== 'FREE_TRIAL') {
      throw new BadRequestError(
        'The selected offering is not a free trial.',
        'NOT_A_FREE_TRIAL',
      );
    }

    await repository.linkBusinessCustomer(business.id, auth.userId);

    const existing = await repository.findTrial(business.id, auth.userId, offering.id);
    if (existing) {
      throw new ConflictError(
        existing.status === 'ACTIVE'
          ? 'You already have an active free trial for this offering.'
          : 'You have already used the free trial for this offering.',
        existing.status === 'ACTIVE' ? 'TRIAL_ALREADY_ACTIVE' : 'TRIAL_ALREADY_USED',
      );
    }

    const trialDays = TRIAL_DAYS;
    const startedAt = new Date();
    const endsAt = new Date(startedAt.getTime() + trialDays * 24 * 60 * 60 * 1000);

    let trial;
    try {
      trial = await repository.createTrial({
        businessId: business.id,
        customerUserId: auth.userId,
        offeringId: offering.id,
        offeringName: offering.name,
        trialDays,
        startedAt,
        endsAt,
      });
    } catch (err) {
      if (pgCode(err) === '23505') {
        throw new ConflictError(
          'You have already activated the free trial for this offering.',
          'TRIAL_ALREADY_ACTIVE',
        );
      }
      throw err;
    }

    const endsLabel = endsAt.toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    void trySendEmail({
      to: auth.email,
      subject: `Your ${trialDays}-day free trial for ${offering.name} is active`,
      html: buildNotificationEmailHtml({
        title: `Free Trial Activated — ${business.name}`,
        greeting: 'Hello,',
        bodyText: [
          `Your ${trialDays}-day free trial for "${offering.name}" with ${business.name} is now active.`,
          '',
          `Trial Duration: ${trialDays} days`,
          `Trial Ends On: ${endsLabel}`,
          '',
          `If you have any questions, reach out to ${business.name} at ${business.email}.`,
        ].join('\n'),
        footerText: `Sent on behalf of ${escapeHtml(business.name)} via BillSphere.`,
      }),
    });

    return {
      business: toPublicBusinessProfile(business),
      offering,
      trial,
    };
  }

  async function listMyTrials(slug: string, auth: AuthenticatedContext) {
    if (auth.accountType !== 'CUSTOMER' || auth.role !== 'CUSTOMER') {
      throw new ForbiddenError(
        'Customer account required.',
        'CUSTOMER_ACCOUNT_REQUIRED',
      );
    }
    const business = await resolveAvailableBusiness(slug);
    const trials = await repository.listCustomerTrials(business.id, auth.userId);
    return {
      trials,
    };
  }

  /** Public list for the main website; only storefront-safe fields. */
  async function listCompanies(): Promise<DirectoryCompanyDto[]> {
    const companies = new Map<string, DirectoryCompanyDto>();
    for (const row of await repository.listDirectory()) {
      const slug = String(row.slug);
      const company = companies.get(slug) ?? {
        slug,
        name: String(row.business_name),
        city: String(row.city ?? ''),
        logoUrl: (row.logo_url as string | null) ?? null,
        tagline: (row.tagline as string | null) ?? null,
        plans: [],
      };
      companies.set(slug, company);
      if (!row.id) continue;
      company.plans.push({
        id: String(row.id),
        name: String(row.name),
        category: (row.category as string | null) ?? null,
        type: row.offering_type as 'FREE_TRIAL' | 'SUBSCRIPTION' | 'ONE_TIME',
        price: row.price == null ? null : Number(row.price),
        billingIntervalUnit: (row.billing_interval_unit as 'MONTH' | 'YEAR' | null) ?? null,
        billingIntervalCount:
          row.billing_interval_count == null ? null : Number(row.billing_interval_count),
      });
    }
    return [...companies.values()];
  }

  return {
    listCompanies,
    getHome,
    listServices,
    getOfferingDetail,
    getPricing,
    submitContact,
    registerCustomer,
    startFreeTrial,
    listMyTrials,
  };
}

export type StorefrontService = ReturnType<typeof createStorefrontService>;
