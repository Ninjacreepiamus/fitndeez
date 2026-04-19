import { prisma } from "@/lib/prisma";

export async function getUserGoals(userId: string) {
  return prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      goalCalories: true,
      goalProtein: true,
      goalCarbs: true,
      goalFat: true,
      goalWeight: true,
    },
  });
}
