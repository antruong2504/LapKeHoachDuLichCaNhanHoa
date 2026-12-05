/**
 * Chuyển đổi chuỗi ID sang BigInt dương hợp lệ. Trả về null nếu không phải số nguyên dương.
 * @param {string|number|bigint|null|undefined} raw
 * @returns {bigint|null}
 */
export const parsePositiveBigInt = (raw) => {
  const str = String(raw ?? '').trim();
  if (!/^\d+$/.test(str)) return null;
  try {
    const val = BigInt(str);
    return val > 0n ? val : null;
  } catch {
    return null;
  }
};

const ID_PARAM_NAMES = ['id', 'dayId', 'stopId', 'dia_diem_id', 'userId', 'groupId'];

/**
 * Gắn kiểm tra tham số ID dạng số nguyên dương cho router Express,
 * tránh lỗi 500 "Cannot convert ... to a BigInt" khi client truyền ID không phải số.
 */
export const attachIdParamGuards = (router) => {
  if (!router || typeof router.param !== 'function') return router;
  for (const paramName of ID_PARAM_NAMES) {
    router.param(paramName, (req, res, next, value) => {
      if (parsePositiveBigInt(value) === null) {
        return res.status(400).json({
          success: false,
          message: 'Tham số ID không hợp lệ',
          data: null,
        });
      }
      return next();
    });
  }
  return router;
};
