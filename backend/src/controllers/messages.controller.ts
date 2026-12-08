import { Request, Response } from 'express';
import prisma from '../config/database';
import {
  MESSAGE_DIRECTION,
  isStudentToAdmin,
  normalizeMessageBody,
  normalizeMessageTitle,
  parseMessageDirection,
  studentSendTitle,
  uniqueStudentIds,
} from '../utils/messagePayload';

function serializeMessage(message: {
  id: string;
  studentId: string;
  title: string;
  body: string;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
  direction?: string;
  student?: {
    id: string;
    name: string;
    baptismName: string | null;
    grade: string;
  };
}) {
  return {
    id: message.id,
    studentId: message.studentId,
    title: message.title,
    body: message.body,
    isRead: message.isRead,
    readAt: message.readAt,
    createdAt: message.createdAt,
    direction: parseMessageDirection(message.direction),
    student: message.student
      ? {
          id: message.student.id,
          name: message.student.name,
          baptismName: message.student.baptismName,
          grade: message.student.grade,
        }
      : undefined,
  };
}

const studentSelect = { id: true, name: true, baptismName: true, grade: true } as const;

export async function sendMessages(req: Request, res: Response) {
  try {
    const title = normalizeMessageTitle(req.body?.title);
    const body = normalizeMessageBody(req.body?.body);
    const allStudents = Boolean(req.body?.allStudents);
    const grade = typeof req.body?.grade === 'string' ? req.body.grade.trim() : '';

    if (!title) {
      return res.status(400).json({ error: '제목을 입력해주세요.' });
    }
    if (!body) {
      return res.status(400).json({ error: '내용을 입력해주세요.' });
    }

    let studentIds = uniqueStudentIds(req.body?.studentIds);

    if (allStudents) {
      const where: { grade?: string | { in: string[] } } = {};
      if (grade) {
        where.grade = grade.includes(',') ? { in: grade.split(',') } : grade;
      }
      const students = await prisma.student.findMany({
        where,
        select: { id: true },
      });
      studentIds = students.map(s => s.id);
    }

    if (studentIds.length === 0) {
      return res.status(400).json({ error: '쪽지를 받을 학생을 선택해주세요.' });
    }

    const existing = await prisma.student.findMany({
      where: { id: { in: studentIds } },
      select: { id: true },
    });
    const existingIds = new Set(existing.map(s => s.id));
    const validIds = studentIds.filter(id => existingIds.has(id));

    if (validIds.length === 0) {
      return res.status(400).json({ error: '선택한 학생을 찾을 수 없습니다.' });
    }

    await prisma.message.createMany({
      data: validIds.map(studentId => ({
        studentId,
        title,
        body,
        direction: MESSAGE_DIRECTION.ADMIN_TO_STUDENT,
      })),
    });

    return res.status(201).json({
      message: `${validIds.length}명에게 쪽지를 보냈습니다.`,
      sentCount: validIds.length,
    });
  } catch (error) {
    console.error('쪽지 발송 오류:', error);
    return res.status(500).json({ error: '쪽지 발송 중 오류가 발생했습니다.' });
  }
}

async function createStudentToAdminMessage(studentId: string, req: Request, res: Response) {
  const title = studentSendTitle(req.body?.title);
  const body = normalizeMessageBody(req.body?.body);

  if (!body) {
    return res.status(400).json({ error: '내용을 입력해주세요.' });
  }

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { id: true },
  });
  if (!student) {
    return res.status(404).json({ error: '학생을 찾을 수 없습니다.' });
  }

  const created = await prisma.message.create({
    data: {
      studentId,
      title,
      body,
      direction: MESSAGE_DIRECTION.STUDENT_TO_ADMIN,
    },
    include: { student: { select: studentSelect } },
  });

  return res.status(201).json({
    message: '쪽지를 보냈습니다.',
    sent: serializeMessage(created),
  });
}

export async function sendMyMessage(req: Request, res: Response) {
  try {
    return await createStudentToAdminMessage(req.student!.studentId, req, res);
  } catch (error) {
    console.error('학생 쪽지 발송 오류:', error);
    return res.status(500).json({ error: '쪽지 발송 중 오류가 발생했습니다.' });
  }
}

export async function sendStudentMessagePublic(req: Request, res: Response) {
  try {
    return await createStudentToAdminMessage(req.params.studentId, req, res);
  } catch (error) {
    console.error('학생 쪽지 발송 오류:', error);
    return res.status(500).json({ error: '쪽지 발송 중 오류가 발생했습니다.' });
  }
}

export async function getAllMessages(req: Request, res: Response) {
  try {
    const { studentId, grade, isRead, direction } = req.query;
    const where: any = {
      direction: parseMessageDirection(direction),
    };

    if (studentId && typeof studentId === 'string') {
      where.studentId = studentId;
    }

    if (isRead === 'true') where.isRead = true;
    if (isRead === 'false') where.isRead = false;

    if (grade && typeof grade === 'string' && grade.trim()) {
      const gradeValue = grade.includes(',') ? { in: grade.split(',') } : grade;
      where.student = { grade: gradeValue };
    }

    const messages = await prisma.message.findMany({
      where,
      include: {
        student: {
          select: studentSelect,
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });

    const unreadWhere = { ...where };
    delete unreadWhere.isRead;
    const unreadCount = await prisma.message.count({
      where: { ...unreadWhere, isRead: false },
    });

    return res.json({
      messages: messages.map(serializeMessage),
      unreadCount,
      total: messages.length,
    });
  } catch (error) {
    console.error('쪽지 목록 조회 오류:', error);
    return res.status(500).json({ error: '쪽지 목록 조회 중 오류가 발생했습니다.' });
  }
}

async function listStudentMessages(studentId: string, direction: string) {
  const messages = await prisma.message.findMany({
    where: { studentId, direction },
    orderBy: { createdAt: 'desc' },
  });

  return {
    messages: messages.map(serializeMessage),
    unreadCount: messages.filter(m => !m.isRead).length,
  };
}

export async function getMyMessages(req: Request, res: Response) {
  try {
    const studentId = req.student!.studentId;
    return res.json(await listStudentMessages(studentId, MESSAGE_DIRECTION.ADMIN_TO_STUDENT));
  } catch (error) {
    console.error('내 쪽지 조회 오류:', error);
    return res.status(500).json({ error: '쪽지 조회 중 오류가 발생했습니다.' });
  }
}

export async function getMySentMessages(req: Request, res: Response) {
  try {
    const studentId = req.student!.studentId;
    return res.json(await listStudentMessages(studentId, MESSAGE_DIRECTION.STUDENT_TO_ADMIN));
  } catch (error) {
    console.error('보낸 쪽지 조회 오류:', error);
    return res.status(500).json({ error: '쪽지 조회 중 오류가 발생했습니다.' });
  }
}

async function requireExistingStudent(studentId: string) {
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { id: true },
  });
  return student;
}

export async function getStudentMessages(req: Request, res: Response) {
  try {
    const { studentId } = req.params;
    const student = await requireExistingStudent(studentId);
    if (!student) {
      return res.status(404).json({ error: '학생을 찾을 수 없습니다.' });
    }

    return res.json(await listStudentMessages(studentId, MESSAGE_DIRECTION.ADMIN_TO_STUDENT));
  } catch (error) {
    console.error('학생 쪽지 조회 오류:', error);
    return res.status(500).json({ error: '쪽지 조회 중 오류가 발생했습니다.' });
  }
}

export async function getStudentSentMessages(req: Request, res: Response) {
  try {
    const { studentId } = req.params;
    const student = await requireExistingStudent(studentId);
    if (!student) {
      return res.status(404).json({ error: '학생을 찾을 수 없습니다.' });
    }

    return res.json(await listStudentMessages(studentId, MESSAGE_DIRECTION.STUDENT_TO_ADMIN));
  } catch (error) {
    console.error('학생 보낸 쪽지 조회 오류:', error);
    return res.status(500).json({ error: '쪽지 조회 중 오류가 발생했습니다.' });
  }
}

export async function getUnreadCount(req: Request, res: Response) {
  try {
    const studentId = req.student?.studentId || req.params.studentId;
    if (!studentId) {
      return res.status(400).json({ error: '학생 정보가 필요합니다.' });
    }

    const unreadCount = await prisma.message.count({
      where: {
        studentId,
        isRead: false,
        direction: MESSAGE_DIRECTION.ADMIN_TO_STUDENT,
      },
    });

    return res.json({ unreadCount });
  } catch (error) {
    return res.status(500).json({ error: '읽지 않은 쪽지 수 조회 중 오류가 발생했습니다.' });
  }
}

async function setMessageReadState(messageId: string, studentId: string | undefined, isRead: boolean) {
  const message = await prisma.message.findUnique({ where: { id: messageId } });
  if (!message) {
    return { status: 404, error: '쪽지를 찾을 수 없습니다.' };
  }
  if (studentId && message.studentId !== studentId) {
    return { status: 403, error: '본인 쪽지만 처리할 수 있습니다.' };
  }
  if (studentId && isStudentToAdmin(message.direction)) {
    return { status: 403, error: '보낸 쪽지는 읽음 처리할 수 없습니다.' };
  }

  const updated = await prisma.message.update({
    where: { id: messageId },
    data: {
      isRead,
      readAt: isRead ? (message.readAt || new Date()) : null,
    },
    include: {
      student: {
        select: studentSelect,
      },
    },
  });

  return { status: 200, message: serializeMessage(updated) };
}

export async function markMyMessageRead(req: Request, res: Response) {
  try {
    const result = await setMessageReadState(req.params.id, req.student!.studentId, true);
    if (result.error) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.json(result.message);
  } catch (error) {
    console.error('쪽지 읽음 처리 오류:', error);
    return res.status(500).json({ error: '읽음 처리 중 오류가 발생했습니다.' });
  }
}

export async function markStudentMessageRead(req: Request, res: Response) {
  try {
    const studentId = typeof req.body?.studentId === 'string' ? req.body.studentId : req.params.studentId;
    const result = await setMessageReadState(req.params.id, studentId, true);
    if (result.error) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.json(result.message);
  } catch (error) {
    console.error('쪽지 읽음 처리 오류:', error);
    return res.status(500).json({ error: '읽음 처리 중 오류가 발생했습니다.' });
  }
}

export async function updateMessageReadByAdmin(req: Request, res: Response) {
  try {
    const isRead = Boolean(req.body?.isRead);
    const result = await setMessageReadState(req.params.id, undefined, isRead);
    if (result.error) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.json(result.message);
  } catch (error) {
    console.error('쪽지 읽음 상태 변경 오류:', error);
    return res.status(500).json({ error: '읽음 상태 변경 중 오류가 발생했습니다.' });
  }
}

export async function deleteMessage(req: Request, res: Response) {
  try {
    await prisma.message.delete({ where: { id: req.params.id } });
    return res.json({ message: '쪽지를 삭제했습니다.' });
  } catch (error) {
    console.error('쪽지 삭제 오류:', error);
    return res.status(500).json({ error: '쪽지 삭제 중 오류가 발생했습니다.' });
  }
}
