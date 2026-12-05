import multer from 'multer'

export const notFound = (req, res, next) => {
  const error = new Error(`Không tìm thấy: ${req.originalUrl}`)
  res.status(404)
  next(error)
}

export const errorHandler = (err, req, res, next) => {
  let statusCode = err?.statusCode || err?.status || (res.statusCode === 200 ? 500 : res.statusCode)
  let message = err?.message || 'Lỗi hệ thống'

  if (err instanceof multer.MulterError) {
    statusCode = 400
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Kích thước file tải lên vượt quá giới hạn cho phép'
    } else if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
      message = 'Số lượng file tải lên vượt quá giới hạn cho phép'
    }
  } else if (message.startsWith('Chỉ chấp nhận file')) {
    statusCode = 400
  }

  res.status(statusCode).json({
    success: false,
    message,
    data: null,
    errors: null,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  })
}
