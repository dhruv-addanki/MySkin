import { prisma } from "./prisma";

export async function hasActiveConsent(userId: string, consentType: string) {
  const consent = await prisma.userConsent.findFirst({
    where: {
      userId,
      consentType,
      granted: true,
      revokedAt: null
    },
    orderBy: { createdAt: "desc" }
  });

  return Boolean(consent);
}

export async function upsertConsent(userId: string, consentType: string, granted: boolean, consentVersion = "v1") {
  return prisma.userConsent.upsert({
    where: {
      userId_consentType_consentVersion: {
        userId,
        consentType,
        consentVersion
      }
    },
    update: {
      granted,
      grantedAt: granted ? new Date() : null,
      revokedAt: granted ? null : new Date()
    },
    create: {
      userId,
      consentType,
      consentVersion,
      granted,
      grantedAt: granted ? new Date() : null,
      revokedAt: granted ? null : new Date()
    }
  });
}
