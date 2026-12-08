import { Request, Response } from 'express';
import prisma from '../config/database';
import {
  normalizeNoticeBody,
  normalizeNoticeTitle,
  parsePublishedFlag,
} from '../utils/shopNoticePayload';

function serializeNotice(notice: {
  id: string;
  title: string;
  body: string;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: notice.id,
    title: notice.title,
    body: notice.body,
    isPublished: notice.isPublished,
    createdAt: notice.createdAt,
    updatedAt: notice.updatedAt,
  };
}

export async function getPublishedNotices(_req: Request, res: Response) {
  try {
    const notices = await prisma.shopNotice.findMany({
      where: { isPublished: true },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return res.json({ notices: notices.map(serializeNotice) });
  } catch (error) {
    console.error('공지 조회 오류:', error);
    return res.status(500).json({ error: '공지사항을 불러오지 못했습니다.' });
  }
}

export async function getAdminNotices(_req: Request, res: Response) {
  try {
    const notices = await prisma.shopNotice.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return res.json({ notices: notices.map(serializeNotice), total: notices.length });
  } catch (error) {
    console.error('관리자 공지 목록 오류:', error);
    return res.status(500).json({ error: '공지 목록을 불러오지 못했습니다.' });
  }
}

export async function createNotice(req: Request, res: Response) {
  try {
    const title = normalizeNoticeTitle(req.body?.title);
    const body = normalizeNoticeBody(req.body?.body);
    if (!title) {
      return res.status(400).json({ error: '제목을 입력해주세요.' });
    }
    if (!body) {
      return res.status(400).json({ error: '내용을 입력해주세요.' });
    }

    const notice = await prisma.shopNotice.create({
      data: {
        title,
        body,
        isPublished: parsePublishedFlag(req.body?.isPublished, true),
      },
    });
    return res.status(201).json(serializeNotice(notice));
  } catch (error) {
    console.error('공지 등록 오류:', error);
    return res.status(500).json({ error: '공지 등록 중 오류가 발생했습니다.' });
  }
}

export async function updateNotice(req: Request, res: Response) {
  try {
    const existing = await prisma.shopNotice.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ error: '공지를 찾을 수 없습니다.' });
    }

    const data: { title?: string; body?: string; isPublished?: boolean } = {};
    if (req.body?.title !== undefined) {
      const title = normalizeNoticeTitle(req.body.title);
      if (!title) {
        return res.status(400).json({ error: '제목을 입력해주세요.' });
      }
      data.title = title;
    }
    if (req.body?.body !== undefined) {
      const body = normalizeNoticeBody(req.body.body);
      if (!body) {
        return res.status(400).json({ error: '내용을 입력해주세요.' });
      }
      data.body = body;
    }
    if (req.body?.isPublished !== undefined) {
      data.isPublished = parsePublishedFlag(req.body.isPublished, existing.isPublished);
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: '변경할 내용이 없습니다.' });
    }

    const notice = await prisma.shopNotice.update({
      where: { id: existing.id },
      data,
    });
    return res.json(serializeNotice(notice));
  } catch (error) {
    console.error('공지 수정 오류:', error);
    return res.status(500).json({ error: '공지 수정 중 오류가 발생했습니다.' });
  }
}

export async function deleteNotice(req: Request, res: Response) {
  try {
    const existing = await prisma.shopNotice.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ error: '공지를 찾을 수 없습니다.' });
    }
    await prisma.shopNotice.delete({ where: { id: existing.id } });
    return res.json({ message: '공지를 삭제했습니다.' });
  } catch (error) {
    console.error('공지 삭제 오류:', error);
    return res.status(500).json({ error: '공지 삭제 중 오류가 발생했습니다.' });
  }
}
