const AppError = require('../utils/AppError');
const fs = require('node:fs/promises');

function validate(schemas) {
  return async (req, res, next) => {
    const validated = { ...req.validated };

    for (const [part, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[part]);
      if (!result.success) {
        await Promise.all((req.files || []).map(file =>
          fs.rm(file.path, { force: true })
        ));
        const details = result.error.issues.map(issue => ({
          field: issue.path.join('.'),
          message: issue.message
        }));
        return next(new AppError(400, 'Request validation failed.', details));
      }

      validated[part] = result.data;
    }

    req.validated = validated;
    next();
  };
}

module.exports = validate;
