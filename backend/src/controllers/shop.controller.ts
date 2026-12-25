import { Request, Response } from 'express';
import ExcelJS from 'exceljs';
import prisma from '../config/database';
import { categoryFromTalentPrice, shopFilterCategories } from '../utils/shopCategories';
import { parseOptionalBoolean, soldOutOrderError } from '../utils/shopSoldOut';
import {
  canCancelOrder,
  cancelActorLabel,
  cancelBlockedReason,
  type CancelActor,
} from '../utils/orderCancel';
import {
  ORDER_STATUS_LABEL,
  displayOrderStatus,
  filterOrdersByDisplayStatus,
  formatOrderItemLine,
  pendingTalentAmount,
} from '../utils/orderStatus';
import {
  applyOrderItemDecision,
  applyPendingItemsDecision,
  chargeOrderTalent,
} from '../utils/shopOrderTalent';
import { collectImageUrls, destroyImageUrls, urlsRemoved } from '../utils/cloudinaryImages';

// 서버 시간대와 무관하게 한국 시간으로 표기한다
function formatKst(date: Date, withTime = true) {
  const kst = new Date(date.getTime() + 9 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = `${kst.getUTCFullYear()}-${pad(kst.getUTCMonth() + 1)}-${pad(kst.getUTCDate())}`;
  return withTime ? `${day} ${pad(kst.getUTCHours())}:${pad(kst.getUTCMinutes())}` : day;
}

// ========== 쇼핑몰 오픈/클로즈 ==========

const SHOP_SETTING_ID = 'default';

async function loadShopSetting() {
  return prisma.shopSetting.upsert({
    where: { id: SHOP_SETTING_ID },
    update: {},
    create: { id: SHOP_SETTING_ID },
  });
}

export async function getShopStatus(req: Request, res: Response) {
  try {
    const setting = await loadShopSetting();
    return res.json({
      isOpen: setting.isOpen,
      closedMessage: setting.closedMessage,
      updatedAt: setting.updatedAt,
    });
  } catch (error) {
    console.error('쇼핑몰 상태 조회 오류:', error);
    return res.status(500).json({ error: '쇼핑몰 상태 조회 중 오류가 발생했습니다.' });
  }
}

export async function updateShopStatus(req: Request, res: Response) {
  try {
    const { isOpen, closedMessage } = req.body;

    if (isOpen === undefined && closedMessage === undefined) {
      return res.status(400).json({ error: '변경할 내용이 없습니다.' });
    }

    const setting = await prisma.shopSetting.upsert({
      where: { id: SHOP_SETTING_ID },
      update: {
        ...(isOpen !== undefined && { isOpen: Boolean(isOpen) }),
        ...(closedMessage !== undefined && { closedMessage: closedMessage || null }),
      },
      create: {
        id: SHOP_SETTING_ID,
        isOpen: isOpen === undefined ? true : Boolean(isOpen),
        closedMessage: closedMessage || null,
      },
    });

    return res.json({
      isOpen: setting.isOpen,
      closedMessage: setting.closedMessage,
      updatedAt: setting.updatedAt,
    });
  } catch (error) {
    console.error('쇼핑몰 상태 변경 오류:', error);
    return res.status(500).json({ error: '쇼핑몰 상태 변경 중 오류가 발생했습니다.' });
  }
}

const MAX_EXTRA_IMAGES = 12;

function parseImageUrls(value: unknown): string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const url = item.trim();
    if (!url || seen.has(url)) continue;
    seen.add(url);
    urls.push(url);
    if (urls.length >= MAX_EXTRA_IMAGES) break;
  }
  return urls;
}

// ========== 상품 (공개) ==========

export async function getProducts(req: Request, res: Response) {
  try {
    const { category, activeOnly } = req.query;
    const where: any = {};

    if (category) where.category = category;
    if (activeOnly !== 'false') where.isActive = true;

    const products = await prisma.product.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    return res.json({ products });
  } catch (error) {
    console.error('상품 목록 조회 오류:', error);
    return res.status(500).json({ error: '상품 목록 조회 중 오류가 발생했습니다.' });
  }
}

export async function getProduct(req: Request, res: Response) {
  try {
    const product = await prisma.product.findUnique({
      where: { id: req.params.id },
    });

    if (!product) {
      return res.status(404).json({ error: '상품을 찾을 수 없습니다.' });
    }

    return res.json(product);
  } catch (error) {
    console.error('상품 조회 오류:', error);
    return res.status(500).json({ error: '상품 조회 중 오류가 발생했습니다.' });
  }
}

export async function getCategories(req: Request, res: Response) {
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      select: { category: true },
      distinct: ['category'],
    });

    return res.json({
      categories: shopFilterCategories(products.map(p => p.category)),
    });
  } catch (error) {
    return res.status(500).json({ error: '카테고리 조회 중 오류가 발생했습니다.' });
  }
}

// ========== 상품 관리 (관리자) ==========

export async function createProduct(req: Request, res: Response) {
  try {
    const { name, description, imageUrl, imageUrls, talentPrice, stock, isSoldOut } = req.body;

    if (!name || talentPrice === undefined) {
      return res.status(400).json({ error: '상품명과 달란트 가격은 필수입니다.' });
    }

    const price = parseInt(talentPrice, 10);
    const product = await prisma.product.create({
      data: {
        name,
        description: description || null,
        imageUrl: imageUrl || null,
        imageUrls: parseImageUrls(imageUrls) ?? [],
        talentPrice: price,
        category: categoryFromTalentPrice(price),
        stock: parseInt(stock, 10) || 0,
        isSoldOut: parseOptionalBoolean(isSoldOut) ?? false,
      },
    });

    return res.status(201).json(product);
  } catch (error) {
    console.error('상품 등록 오류:', error);
    return res.status(500).json({ error: '상품 등록 중 오류가 발생했습니다.' });
  }
}

export async function updateProduct(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { name, description, imageUrl, imageUrls, talentPrice, stock, isActive, isSoldOut } = req.body;
    const soldOut = parseOptionalBoolean(isSoldOut);
    const parsedImageUrls = parseImageUrls(imageUrls);

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return res.status(404).json({ error: '상품을 찾을 수 없습니다.' });
    }

    const nextPrice = talentPrice !== undefined ? parseInt(talentPrice, 10) : existing.talentPrice;
    const nextImageUrl = imageUrl !== undefined ? (imageUrl || null) : existing.imageUrl;
    const nextImageUrls = parsedImageUrls !== undefined ? parsedImageUrls : existing.imageUrls;
    const removedUrls = urlsRemoved(
      collectImageUrls(existing),
      collectImageUrls({ imageUrl: nextImageUrl, imageUrls: nextImageUrls }),
    );

    const product = await prisma.product.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description: description || null }),
        ...(imageUrl !== undefined && { imageUrl: imageUrl || null }),
        ...(parsedImageUrls !== undefined && { imageUrls: parsedImageUrls }),
        ...(talentPrice !== undefined && { talentPrice: nextPrice }),
        category: categoryFromTalentPrice(nextPrice),
        ...(stock !== undefined && { stock: parseInt(stock, 10) }),
        ...(isActive !== undefined && { isActive }),
        ...(soldOut !== undefined && { isSoldOut: soldOut }),
      },
    });

    if (removedUrls.length > 0) {
      await destroyImageUrls(removedUrls);
    }

    return res.json(product);
  } catch (error) {
    console.error('상품 수정 오류:', error);
    return res.status(500).json({ error: '상품 수정 중 오류가 발생했습니다.' });
  }
}

export async function deleteProduct(req: Request, res: Response) {
  try {
    const existing = await prisma.product.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      return res.status(404).json({ error: '상품을 찾을 수 없습니다.' });
    }

    await prisma.product.delete({ where: { id: req.params.id } });
    await destroyImageUrls(collectImageUrls(existing));
    return res.json({ message: '상품이 삭제되었습니다.' });
  } catch (error) {
    console.error('상품 삭제 오류:', error);
    return res.status(500).json({ error: '상품 삭제 중 오류가 발생했습니다.' });
  }
}

// ========== 주문 (학생) ==========

export async function createOrder(req: Request, res: Response) {
  try {
    const studentId = req.student!.studentId;
    const { items, studentMemo } = req.body;

    const setting = await loadShopSetting();
    if (!setting.isOpen) {
      return res.status(403).json({
        error: setting.closedMessage || '지금은 은총쇼핑몰이 닫혀 있어 신청할 수 없습니다.',
      });
    }

    if (!items || items.length === 0) {
      return res.status(400).json({ error: '신청할 상품을 선택해주세요.' });
    }

    const productIds = items.map((i: any) => i.productId);
    const products = await prisma.product.findMany({
      where: { id: { in: productIds }, isActive: true },
    });

    if (products.length !== productIds.length) {
      return res.status(400).json({ error: '일부 상품을 찾을 수 없거나 판매 중지된 상품입니다.' });
    }

    const productMap = new Map(products.map(p => [p.id, p]));
    let totalTalent = 0;
    const orderItems: { productId: string; quantity: number; priceAtOrder: number }[] = [];

    for (const item of items) {
      const product = productMap.get(item.productId)!;
      const qty = parseInt(item.quantity, 10) || 1;

      if (product.isSoldOut) {
        return res.status(400).json({ error: soldOutOrderError(product.name) });
      }

      if (product.stock > 0 && product.stock < qty) {
        return res.status(400).json({ error: `'${product.name}'의 재고가 부족합니다. (남은 수량: ${product.stock})` });
      }

      totalTalent += product.talentPrice * qty;
      orderItems.push({
        productId: product.id,
        quantity: qty,
        priceAtOrder: product.talentPrice,
      });
    }

    const student = await prisma.student.findUnique({ where: { id: studentId } });
    if (!student) {
      return res.status(404).json({ error: '학생 정보를 찾을 수 없습니다.' });
    }

    if (student.talent < totalTalent) {
      return res.status(400).json({
        error: `달란트가 부족합니다. (보유: ${student.talent}개, 필요: ${totalTalent}개)`,
      });
    }

    const memo = typeof studentMemo === 'string' ? studentMemo.trim().slice(0, 300) : '';
    const itemNames = orderItems
      .map((item) => {
        const product = productMap.get(item.productId)!;
        return item.quantity > 1 ? `${product.name} x${item.quantity}` : product.name;
      })
      .join(', ');

    try {
      const order = await prisma.$transaction(async (tx) => {
        const created = await tx.order.create({
          data: {
            studentId,
            totalTalent,
            studentMemo: memo || null,
            items: { create: orderItems },
          },
        });

        const charged = await chargeOrderTalent(tx, created.id, itemNames);
        if (charged === 'insufficient') {
          throw Object.assign(new Error('INSUFFICIENT_TALENT'), { code: 'INSUFFICIENT_TALENT' });
        }

        return tx.order.findUniqueOrThrow({
          where: { id: created.id },
          include: {
            items: { include: { product: true } },
            student: true,
          },
        });
      });

      return res.status(201).json(order);
    } catch (error: any) {
      if (error?.code === 'INSUFFICIENT_TALENT' || error?.message === 'INSUFFICIENT_TALENT') {
        const latest = await prisma.student.findUnique({ where: { id: studentId } });
        return res.status(400).json({
          error: `달란트가 부족합니다. (보유: ${latest?.talent ?? student.talent}개, 필요: ${totalTalent}개)`,
        });
      }
      throw error;
    }
  } catch (error) {
    console.error('주문 생성 오류:', error);
    return res.status(500).json({ error: '신청 중 오류가 발생했습니다.' });
  }
}

export async function getMyOrders(req: Request, res: Response) {
  try {
    const studentId = req.student!.studentId;

    const orders = await prisma.order.findMany({
      where: { studentId },
      include: {
        items: { include: { product: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json({ orders: filterOrdersByDisplayStatus(orders) });
  } catch (error) {
    console.error('내 주문 조회 오류:', error);
    return res.status(500).json({ error: '신청 내역 조회 중 오류가 발생했습니다.' });
  }
}

// ========== 주문 관리 (관리자) ==========

export async function getAllOrders(req: Request, res: Response) {
  try {
    const { status } = req.query;
    const statusFilter = typeof status === 'string' ? status : '';

    const orders = await prisma.order.findMany({
      include: {
        student: true,
        items: { include: { product: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return res.json({
      orders: filterOrdersByDisplayStatus(orders, statusFilter || null),
    });
  } catch (error) {
    console.error('주문 목록 조회 오류:', error);
    return res.status(500).json({ error: '신청 목록 조회 중 오류가 발생했습니다.' });
  }
}

export async function exportOrdersExcel(req: Request, res: Response) {
  try {
    const { status } = req.query;
    const statusFilter = typeof status === 'string' ? status : '';

    const fetched = await prisma.order.findMany({
      include: {
        student: true,
        items: { include: { product: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    const orders = filterOrdersByDisplayStatus(fetched, statusFilter || null);

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('상품 신청 현황');

    sheet.columns = [
      { header: '번호', key: 'no', width: 6 },
      { header: '신청일시', key: 'createdAt', width: 18 },
      { header: '학년', key: 'grade', width: 10 },
      { header: '이름', key: 'name', width: 12 },
      { header: '세례명', key: 'baptismName', width: 12 },
      { header: '신청 상품', key: 'items', width: 48 },
      { header: '달란트', key: 'totalTalent', width: 10 },
      { header: '상태', key: 'status', width: 12 },
      { header: '취소자', key: 'cancelledBy', width: 10 },
      { header: '취소일시', key: 'cancelledAt', width: 18 },
      { header: '요청사항', key: 'studentMemo', width: 32 },
      { header: '관리자 메모', key: 'adminMemo', width: 24 },
    ];

    orders.forEach((order, index) => {
      sheet.addRow({
        no: index + 1,
        createdAt: formatKst(order.createdAt),
        grade: order.student.grade,
        name: order.student.name,
        baptismName: order.student.baptismName || '',
        items: order.items.map((item) => formatOrderItemLine(item)).join(', '),
        totalTalent: order.totalTalent,
        status: ORDER_STATUS_LABEL[displayOrderStatus(order)] || displayOrderStatus(order),
        cancelledBy: cancelActorLabel(order.cancelledBy),
        cancelledAt: order.cancelledAt ? formatKst(order.cancelledAt) : '',
        studentMemo: order.studentMemo || '',
        adminMemo: order.adminMemo || '',
      });
    });

    sheet.getRow(1).font = { bold: true };
    sheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFDE8C0' },
    };

    sheet.getColumn('items').alignment = { wrapText: true, vertical: 'top' };
    sheet.getColumn('studentMemo').alignment = { wrapText: true, vertical: 'top' };
    sheet.getColumn('adminMemo').alignment = { wrapText: true, vertical: 'top' };

    const totalTalent = orders.reduce((sum, o) => sum + o.totalTalent, 0);
    const countBy = (value: string) => orders.filter(o => o.status === value).length;
    const itemCountBy = (value: string) => orders.reduce(
      (sum, order) => sum + order.items.filter((item) => item.status === value).length,
      0,
    );

    sheet.addRow({});
    sheet.addRow({
      no: '합계',
      createdAt: `총 ${orders.length}건`,
      grade: `대기중 ${countBy('pending')}`,
      name: `승인 ${countBy('approved')} / 부분 ${countBy('partial')}`,
      baptismName: `거절 ${countBy('rejected')} / 취소 ${countBy('cancelled')}`,
      items: `항목 대기 ${itemCountBy('pending')} / 승인 ${itemCountBy('approved')} / 거절 ${itemCountBy('rejected')} / 취소 ${itemCountBy('cancelled')}`,
      totalTalent,
    }).font = { bold: true };

    const buffer = await workbook.xlsx.writeBuffer();

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=shop_orders_${formatKst(new Date(), false)}.xlsx`
    );

    return res.send(buffer);
  } catch (error) {
    console.error('신청 현황 엑셀 내보내기 오류:', error);
    return res.status(500).json({ error: '엑셀 내보내기 중 오류가 발생했습니다.' });
  }
}

function decisionErrorResponse(error: any) {
  if (error?.code === 'NOT_FOUND') {
    return { status: 404, error: error.message };
  }
  if (error?.code === 'ALREADY_PROCESSED') {
    return { status: 400, error: error.message };
  }
  return null;
}

export async function approveOrder(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { adminMemo } = req.body;

    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: { include: { product: true } }, student: true },
    });

    if (!order) return res.status(404).json({ error: '신청을 찾을 수 없습니다.' });

    try {
      const result = await prisma.$transaction(async (tx) => (
        applyPendingItemsDecision(tx, {
          orderId: id,
          nextStatus: 'approved',
          adminMemo: adminMemo || null,
        })
      ));

      return res.json({
        message: result.count > 1
          ? `대기 항목 ${result.count}개가 승인되었습니다.`
          : '신청이 승인되었습니다.',
        count: result.count,
        orderStatus: result.orderStatus,
      });
    } catch (error: any) {
      const mapped = decisionErrorResponse(error);
      if (mapped) return res.status(mapped.status).json({ error: mapped.error });
      if (error?.code === 'INSUFFICIENT_TALENT' || error?.message === 'INSUFFICIENT_TALENT') {
        const latest = await prisma.student.findUnique({ where: { id: order.studentId } });
        return res.status(400).json({
          error: `학생의 달란트가 부족합니다. (보유: ${latest?.talent ?? order.student.talent}개, 필요: ${order.totalTalent}개)`,
        });
      }
      throw error;
    }
  } catch (error) {
    console.error('주문 승인 오류:', error);
    return res.status(500).json({ error: '승인 처리 중 오류가 발생했습니다.' });
  }
}

export async function rejectOrder(req: Request, res: Response) {
  try {
    const { id } = req.params;
    const { adminMemo } = req.body;

    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!order) return res.status(404).json({ error: '신청을 찾을 수 없습니다.' });

    try {
      const result = await prisma.$transaction(async (tx) => (
        applyPendingItemsDecision(tx, {
          orderId: id,
          nextStatus: 'rejected',
          adminMemo: adminMemo || null,
        })
      ));

      return res.json({
        message: result.refunded > 0
          ? `대기 항목이 거절되었고 ${result.refunded} 달란트가 환불되었습니다.`
          : '대기 항목이 거절되었습니다.',
        refundedTalent: result.refunded,
        count: result.count,
        orderStatus: result.orderStatus,
      });
    } catch (error: any) {
      const mapped = decisionErrorResponse(error);
      if (mapped) return res.status(mapped.status).json({ error: mapped.error });
      throw error;
    }
  } catch (error) {
    console.error('주문 거절 오류:', error);
    return res.status(500).json({ error: '거절 처리 중 오류가 발생했습니다.' });
  }
}

export async function approveOrderItem(req: Request, res: Response) {
  try {
    const { id, itemId } = req.params;
    const { adminMemo } = req.body || {};

    const order = await prisma.order.findUnique({
      where: { id },
      include: { student: true, items: true },
    });
    if (!order) return res.status(404).json({ error: '신청을 찾을 수 없습니다.' });
    if (!order.items.some((item) => item.id === itemId)) {
      return res.status(404).json({ error: '신청 항목을 찾을 수 없습니다.' });
    }

    try {
      const result = await prisma.$transaction(async (tx) => (
        applyOrderItemDecision(tx, {
          orderId: id,
          itemId,
          nextStatus: 'approved',
          adminMemo: adminMemo || null,
        })
      ));

      return res.json({
        message: result.itemName
          ? `'${result.itemName}' 항목이 승인되었습니다.`
          : '항목이 승인되었습니다.',
        orderStatus: result.orderStatus,
      });
    } catch (error: any) {
      const mapped = decisionErrorResponse(error);
      if (mapped) return res.status(mapped.status).json({ error: mapped.error });
      if (error?.code === 'INSUFFICIENT_TALENT' || error?.message === 'INSUFFICIENT_TALENT') {
        const latest = await prisma.student.findUnique({ where: { id: order.studentId } });
        return res.status(400).json({
          error: `학생의 달란트가 부족합니다. (보유: ${latest?.talent ?? order.student.talent}개, 필요: ${order.totalTalent}개)`,
        });
      }
      throw error;
    }
  } catch (error) {
    console.error('항목 승인 오류:', error);
    return res.status(500).json({ error: '승인 처리 중 오류가 발생했습니다.' });
  }
}

export async function cancelOrderItem(req: Request, res: Response) {
  try {
    const { id, itemId } = req.params;
    const { adminMemo } = req.body || {};

    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!order) return res.status(404).json({ error: '신청을 찾을 수 없습니다.' });
    if (!order.items.some((item) => item.id === itemId)) {
      return res.status(404).json({ error: '신청 항목을 찾을 수 없습니다.' });
    }

    try {
      const result = await prisma.$transaction(async (tx) => (
        applyOrderItemDecision(tx, {
          orderId: id,
          itemId,
          nextStatus: 'cancelled',
          adminMemo: typeof adminMemo === 'string' ? adminMemo.trim().slice(0, 300) : null,
          cancelledBy: 'admin',
        })
      ));

      return res.json({
        message: result.refunded > 0
          ? `'${result.itemName || '항목'}' 항목이 취소되었고 ${result.refunded} 달란트가 환불되었습니다.`
          : `'${result.itemName || '항목'}' 항목이 취소되었습니다.`,
        refundedTalent: result.refunded,
        orderStatus: result.orderStatus,
      });
    } catch (error: any) {
      const mapped = decisionErrorResponse(error);
      if (mapped) return res.status(mapped.status).json({ error: mapped.error });
      throw error;
    }
  } catch (error) {
    console.error('항목 취소 오류:', error);
    return res.status(500).json({ error: '취소 처리 중 오류가 발생했습니다.' });
  }
}

export async function rejectOrderItem(req: Request, res: Response) {
  try {
    const { id, itemId } = req.params;
    const { adminMemo } = req.body || {};

    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!order) return res.status(404).json({ error: '신청을 찾을 수 없습니다.' });
    if (!order.items.some((item) => item.id === itemId)) {
      return res.status(404).json({ error: '신청 항목을 찾을 수 없습니다.' });
    }

    try {
      const result = await prisma.$transaction(async (tx) => (
        applyOrderItemDecision(tx, {
          orderId: id,
          itemId,
          nextStatus: 'rejected',
          adminMemo: adminMemo || null,
        })
      ));

      return res.json({
        message: result.refunded > 0
          ? `'${result.itemName || '항목'}' 항목이 거절되었고 ${result.refunded} 달란트가 환불되었습니다.`
          : `'${result.itemName || '항목'}' 항목이 거절되었습니다.`,
        refundedTalent: result.refunded,
        orderStatus: result.orderStatus,
      });
    } catch (error: any) {
      const mapped = decisionErrorResponse(error);
      if (mapped) return res.status(mapped.status).json({ error: mapped.error });
      throw error;
    }
  } catch (error) {
    console.error('항목 거절 오류:', error);
    return res.status(500).json({ error: '거절 처리 중 오류가 발생했습니다.' });
  }
}

async function cancelOrderByActor(
  orderId: string,
  actor: CancelActor,
  options: { studentId?: string; adminMemo?: string } = {},
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { include: { product: true } }, student: true },
  });

  if (!order) {
    return { status: 404, error: '신청을 찾을 수 없습니다.' };
  }

  if (options.studentId && order.studentId !== options.studentId) {
    return { status: 403, error: '본인 신청만 취소할 수 있습니다.' };
  }

  if (!canCancelOrder(order.status, order.items, actor)) {
    return { status: 400, error: cancelBlockedReason(order.status, order.items, actor) };
  }

  const memo = typeof options.adminMemo === 'string' ? options.adminMemo.trim().slice(0, 300) : '';
  const pendingTalent = pendingTalentAmount(order.items);
  let previousStatus = order.status;
  let refundAmount = 0;
  let cancelledCount = 0;
  let nextStatus = order.status;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const current = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!current || !canCancelOrder(current.status, current.items, actor)) {
        throw Object.assign(
          new Error(current ? cancelBlockedReason(current.status, current.items, actor) : '신청을 찾을 수 없습니다.'),
          { code: current ? 'ALREADY_PROCESSED' : 'NOT_FOUND' },
        );
      }

      previousStatus = current.status;
      return applyPendingItemsDecision(tx, {
        orderId,
        nextStatus: 'cancelled',
        adminMemo: actor === 'admin' ? memo : undefined,
        cancelledBy: actor,
      });
    });
    refundAmount = result.refunded;
    cancelledCount = result.count;
    nextStatus = result.orderStatus;
  } catch (error: any) {
    if (error?.code === 'NOT_FOUND') {
      return { status: 404, error: error.message };
    }
    return { status: 400, error: error.message || '취소 처리 중 오류가 발생했습니다.' };
  }

  const label = actor === 'admin' ? '항목' : '대기 항목';
  const refundMessage = refundAmount > 0
    ? `${label}이 취소되었고 ${refundAmount} 달란트가 환불되었습니다.`
    : `${label}이 취소되었습니다.`;

  return {
    status: 200,
    message: refundMessage,
    refundedTalent: refundAmount,
    cancelledCount,
    pendingTalent,
    previousStatus,
    orderStatus: nextStatus,
  };
}

export async function cancelMyOrder(req: Request, res: Response) {
  try {
    const result = await cancelOrderByActor(req.params.id, 'student', {
      studentId: req.student!.studentId,
    });

    if (result.error) {
      return res.status(result.status).json({ error: result.error });
    }

    return res.json({
      message: result.message,
      refundedTalent: result.refundedTalent,
      previousStatus: result.previousStatus,
    });
  } catch (error: any) {
    console.error('주문 취소 오류:', error);
    return res.status(400).json({ error: error.message || '취소 처리 중 오류가 발생했습니다.' });
  }
}

export async function cancelOrderByAdmin(req: Request, res: Response) {
  try {
    const { adminMemo } = req.body || {};
    const result = await cancelOrderByActor(req.params.id, 'admin', { adminMemo });

    if (result.error) {
      return res.status(result.status).json({ error: result.error });
    }

    return res.json({
      message: result.message,
      refundedTalent: result.refundedTalent,
      previousStatus: result.previousStatus,
    });
  } catch (error: any) {
    console.error('관리자 주문 취소 오류:', error);
    return res.status(400).json({ error: error.message || '취소 처리 중 오류가 발생했습니다.' });
  }
}
