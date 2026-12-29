import type { AuthDatabase } from '../../../config/database';
import { env } from '../../../config/env';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../../utils/app-error';
import { AuthenticatedContext, InvitationValidationDto } from '../types/auth.types';
import { generateOpaqueToken, hashToken, normalizeEmail } from '../utils/token.utils';
import { CreateInvitationInput } from '../validations/auth.validation';
import { EmailService, defaultEmailService } from './email.service';

export function createInvitationService(
  db: AuthDatabase,
  emailService: EmailService = defaultEmailService,
) {
  async function createInvitation(
    actor: AuthenticatedContext,
    input: CreateInvitationInput,
  ) {
    if (actor.accountType !== 'BUSINESS' || !actor.businessId) {
      throw new ForbiddenError(
        'Only authenticated business accounts can invite customers.',
        'BUSINESS_ACCOUNT_REQUIRED',
      );
    }

    if (actor.role !== 'BUSINESS_OWNER' && actor.role !== 'BUSINESS_MEMBER') {
      throw new ForbiddenError('Insufficient permissions to create invitations.', 'FORBIDDEN');
    }

    const email = normalizeEmail(input.email);

    const business = await db.business.findUnique({
      where: { id: actor.businessId },
    });

    if (!business) {
      throw new NotFoundError('Associated business not found.', 'BUSINESS_NOT_FOUND');
    }

    const existingUser = await db.user.findUnique({
      where: { email },
      include: { customerProfile: true },
    });

    if (existingUser) {
      throw new ConflictError(
        'An account with this email address already exists.',
        'EMAIL_ALREADY_REGISTERED',
      );
    }

    // Revoke any previous pending invitations for the same email & business
    await db.businessInvitation.updateMany({
      where: {
        businessId: actor.businessId,
        email,
        status: 'PENDING',
      },
      data: {
        status: 'REVOKED',
      },
    });

    const rawToken = generateOpaqueToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresInHours = input.expiresInHours ?? env.INVITATION_EXPIRES_HOURS;
    const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000);

    const invitation = await db.businessInvitation.create({
      data: {
        businessId: actor.businessId,
        invitedByUserId: actor.userId,
        email,
        fullName: input.fullName?.trim() || null,
        tokenHash,
        status: 'PENDING',
        expiresAt,
      },
      include: {
        business: { select: { id: true, name: true } },
      },
    });

    const invitationUrl = `${env.FRONTEND_URL.replace(/\/$/, '')}/register/customer?token=${encodeURIComponent(rawToken)}`;

    // Dispatch email non-blockingly / best-effort without leaking invitation token in logs
    const emailQueued = await emailService.sendCustomerInvitation({
      toEmail: email,
      toName: invitation.fullName,
      businessName: business.name,
      invitationUrl,
      expiresAt,
    });

    return {
      id: invitation.id,
      businessId: invitation.businessId,
      businessName: invitation.business.name,
      email: invitation.email,
      fullName: invitation.fullName,
      status: invitation.status,
      expiresAt: invitation.expiresAt.toISOString(),
      invitationUrl,
      // Token returned only to the inviting business admin upon creation so it can be shared if email is not yet configured
      invitationToken: rawToken,
      emailDispatched: emailQueued,
    };
  }

  async function validateInvitationToken(rawToken: string): Promise<InvitationValidationDto> {
    if (!rawToken || rawToken.trim().length < 16) {
      throw new BadRequestError('Invalid invitation token.', 'INVALID_INVITATION');
    }

    const tokenHash = hashToken(rawToken.trim());
    const invitation = await db.businessInvitation.findUnique({
      where: { tokenHash },
      include: {
        business: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
      },
    });

    if (!invitation) {
      throw new BadRequestError(
        'This invitation link is invalid or has already been removed.',
        'INVALID_INVITATION',
      );
    }

    if (invitation.status === 'ACCEPTED') {
      throw new BadRequestError(
        'This invitation has already been used to create an account.',
        'INVITATION_ALREADY_USED',
      );
    }

    if (invitation.status === 'REVOKED') {
      throw new BadRequestError(
        'This invitation has been revoked by the business.',
        'INVITATION_REVOKED',
      );
    }

    if (invitation.status === 'EXPIRED' || invitation.expiresAt.getTime() <= Date.now()) {
      if (invitation.status === 'PENDING') {
        await db.businessInvitation.update({
          where: { id: invitation.id },
          data: { status: 'EXPIRED' },
        });
      }
      throw new BadRequestError(
        'This invitation has expired. Please request a new invitation from the business.',
        'INVITATION_EXPIRED',
      );
    }

    if (invitation.business.status === 'SUSPENDED') {
      throw new ForbiddenError(
        'The inviting business account is currently unavailable.',
        'BUSINESS_SUSPENDED',
      );
    }

    return {
      valid: true,
      email: invitation.email,
      fullName: invitation.fullName,
      businessName: invitation.business.name,
      expiresAt: invitation.expiresAt.toISOString(),
    };
  }

  async function listBusinessInvitations(actor: AuthenticatedContext, targetBusinessId: string) {
    if (actor.accountType !== 'BUSINESS' || !actor.businessId) {
      throw new ForbiddenError(
        'Only business accounts can view business invitations.',
        'FORBIDDEN',
      );
    }

    if (actor.businessId !== targetBusinessId) {
      throw new ForbiddenError(
        'You do not have access to another business’s invitations.',
        'CROSS_TENANT_ACCESS_DENIED',
      );
    }

    const invitations = await db.businessInvitation.findMany({
      where: { businessId: targetBusinessId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        businessId: true,
        email: true,
        fullName: true,
        status: true,
        expiresAt: true,
        acceptedAt: true,
        createdAt: true,
      },
    });

    return invitations.map((inv: Record<string, any>) => ({
      ...inv,
      expiresAt: inv.expiresAt.toISOString(),
      acceptedAt: inv.acceptedAt ? inv.acceptedAt.toISOString() : null,
      createdAt: inv.createdAt.toISOString(),
    }));
  }

  return {
    createInvitation,
    validateInvitationToken,
    listBusinessInvitations,
  };
}

export type InvitationService = ReturnType<typeof createInvitationService>;
