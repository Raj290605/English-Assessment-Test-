import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/services/authService';

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const setId = searchParams.get('setId');

    if (!setId) {
      return NextResponse.json({ error: 'Question Set ID is required' }, { status: 400 });
    }

    const questions = await prisma.question.findMany({
      where: { questionSetId: setId, isActive: true },
      orderBy: { questionNumber: 'asc' },
    });
    return NextResponse.json(questions);
  } catch (error) {
    console.error('Error fetching questions:', error);
    return NextResponse.json({ error: 'Failed to fetch questions' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { id, promptText } = body;

    if (!id) {
      return NextResponse.json({ error: 'Question ID is required' }, { status: 400 });
    }

    if (!promptText) {
      return NextResponse.json({ error: 'Prompt text is required' }, { status: 400 });
    }

    const updatedQuestion = await prisma.question.update({
      where: { id },
      data: {
        promptText,
      },
    });

    return NextResponse.json(updatedQuestion);
  } catch (error) {
    console.error('Error updating question:', error);
    return NextResponse.json({ error: 'Failed to update question' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { promptText, questionSetId } = body;

    if (!promptText || !promptText.trim()) {
      return NextResponse.json({ error: 'Prompt text is required' }, { status: 400 });
    }

    if (!questionSetId) {
      return NextResponse.json({ error: 'Question Set ID is required' }, { status: 400 });
    }

    // Verify set exists
    const questionSetExists = await prisma.questionSet.findUnique({
      where: { id: questionSetId }
    });

    if (!questionSetExists) {
      return NextResponse.json({ error: 'Question Set not found' }, { status: 404 });
    }

    // Get next question number atomically
    const newQuestion = await prisma.$transaction(async (tx) => {
      const maxQuestion = await tx.question.findFirst({
        where: { questionSetId, isActive: true },
        orderBy: { questionNumber: 'desc' },
      });

      const nextNumber = maxQuestion ? maxQuestion.questionNumber + 1 : 1;

      return tx.question.create({
        data: {
          promptText: promptText.trim(),
          questionSetId,
          questionNumber: nextNumber,
          timeLimitSec: 120, // default time limit
          isActive: true
        }
      });
    });

    return NextResponse.json(newQuestion, { status: 201 });
  } catch (error) {
    console.error('Error creating question:', error);
    return NextResponse.json({ error: 'Failed to create question' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getSession();
    if (!session || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    let id = searchParams.get('id');

    if (!id) {
      try {
        const body = await request.json();
        id = body?.id;
      } catch {
        // Ignore empty or non-JSON body when checking for id
      }
    }

    if (!id) {
      return NextResponse.json({ error: 'Question ID is required' }, { status: 400 });
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const question = await tx.question.findUnique({
          where: { id },
          include: {
            _count: {
              select: {
                assessments: true,
                responses: true,
              },
            },
          },
        });

        if (!question || !question.isActive) {
          return { notFound: true as const };
        }

        const { questionSetId, questionNumber: deletedNumber } = question;
        const isReferenced = question._count.assessments > 0 || question._count.responses > 0;

        if (isReferenced) {
          // Archive instead of hard-deleting to preserve existing assessment snapshots & responses
          const minQuestion = await tx.question.findFirst({
            where: { questionSetId },
            orderBy: { questionNumber: 'asc' },
            select: { questionNumber: true },
          });
          const archivedNumber =
            minQuestion && minQuestion.questionNumber < 0
              ? minQuestion.questionNumber - 1
              : -1;

          await tx.question.update({
            where: { id },
            data: {
              isActive: false,
              questionNumber: archivedNumber,
            },
          });
        } else {
          await tx.question.delete({
            where: { id },
          });
        }

        // Collision-safe bulk renumbering for remaining active questions in the same set
        if (questionSetId) {
          const OFFSET = 1000000;
          await tx.question.updateMany({
            where: {
              questionSetId,
              isActive: true,
              questionNumber: { gt: deletedNumber },
            },
            data: {
              questionNumber: { increment: OFFSET },
            },
          });

          await tx.question.updateMany({
            where: {
              questionSetId,
              isActive: true,
              questionNumber: { gt: deletedNumber + OFFSET },
            },
            data: {
              questionNumber: { decrement: OFFSET + 1 },
            },
          });
        }

        return { notFound: false as const, archived: isReferenced };
      },
      { maxWait: 5000, timeout: 15000 }
    );

    if (result.notFound) {
      return NextResponse.json({ error: 'Question not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      archived: result.archived,
      message: 'Question deleted successfully.',
    });
  } catch (error) {
    console.error('Error deleting question:', error);
    return NextResponse.json({ error: 'Failed to delete question' }, { status: 500 });
  }
}
