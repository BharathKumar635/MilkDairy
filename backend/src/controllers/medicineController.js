import { Medicine } from '../models/index.js';
import { assertDatabaseConnected, escapeRegex } from '../utils/controllerHelpers.js';

const MEDICINE_FIELDS =
  'medicineId medicineName brandName expiryDate cost orderNumber description medicineType imageUrl createdAt';

export async function listMedicines(req, res, next) {
  try {
    assertDatabaseConnected();

    const search = typeof req.query?.search === 'string' ? req.query.search.trim() : '';
    const query = {};

    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      query.$or = [
        { medicineName: regex },
        { brandName: regex },
        { orderNumber: regex },
      ];
    }

    const medicines = await Medicine.find(query, MEDICINE_FIELDS)
      .sort({ createdAt: -1, medicineName: 1 })
      .lean();

    res.status(200).json({
      status: 'ok',
      count: medicines.length,
      data: medicines,
    });
  } catch (error) {
    next(error);
  }
}
