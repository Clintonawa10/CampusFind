const { z } = require('zod');

const { supabaseAdmin } = require('../config/supabase');

const categorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(200).nullable().optional()
});

const updateCategorySchema = categorySchema.partial();

const idSchema = z.string().uuid();

function sendError(res, message, status = 400) {
  return res.status(status).json({ success: false, message });
}

// Postgres unique-violation (categories.name is UNIQUE)
function isDuplicateError(error) {
  return error && error.code === '23505';
}

// GET ALL CATEGORIES (public, used by the report form and filters)
async function getCategories(req, res, next) {
  try {
    const { data, error } = await supabaseAdmin
      .from('categories')
      .select('id, name, description')
      .order('name', { ascending: true });

    if (error) throw error;

    // Keep "Others" at the bottom of the dropdown.
    const categories = [...data].sort((a, b) => {
      if (a.name === 'Others') return 1;
      if (b.name === 'Others') return -1;
      return a.name.localeCompare(b.name);
    });

    // Categories rarely change, so let browsers cache them briefly.
    res.set('Cache-Control', 'public, max-age=300');

    return res.status(200).json({
      success: true,
      count: categories.length,
      categories
    });
  } catch (error) {
    next(error);
  }
}

// GET ONE CATEGORY (public)
async function getCategoryById(req, res, next) {
  try {
    if (!idSchema.safeParse(req.params.id).success) {
      return sendError(res, 'Invalid category id.');
    }

    const { data, error } = await supabaseAdmin
      .from('categories')
      .select('id, name, description, created_at')
      .eq('id', req.params.id)
      .maybeSingle();

    if (error) throw error;

    if (!data) return sendError(res, 'Category not found.', 404);

    return res.status(200).json({ success: true, category: data });
  } catch (error) {
    next(error);
  }
}

// CREATE CATEGORY (admin only)
async function createCategory(req, res, next) {
  try {
    const validation = categorySchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Please check the category details.',
        errors: validation.error.flatten().fieldErrors
      });
    }

    const { data, error } = await supabaseAdmin
      .from('categories')
      .insert(validation.data)
      .select()
      .single();

    if (isDuplicateError(error)) {
      return sendError(res, 'A category with this name already exists.', 409);
    }
    if (error) throw error;

    return res.status(201).json({
      success: true,
      message: 'Category created successfully.',
      category: data
    });
  } catch (error) {
    next(error);
  }
}

// UPDATE CATEGORY (admin only)
async function updateCategory(req, res, next) {
  try {
    if (!idSchema.safeParse(req.params.id).success) {
      return sendError(res, 'Invalid category id.');
    }

    const validation = updateCategorySchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid category details.',
        errors: validation.error.flatten().fieldErrors
      });
    }

    if (Object.keys(validation.data).length === 0) {
      return sendError(res, 'Provide at least one field to update.');
    }

    const { data, error } = await supabaseAdmin
      .from('categories')
      .update(validation.data)
      .eq('id', req.params.id)
      .select()
      .maybeSingle();

    if (isDuplicateError(error)) {
      return sendError(res, 'A category with this name already exists.', 409);
    }
    if (error) throw error;

    if (!data) return sendError(res, 'Category not found.', 404);

    return res.status(200).json({
      success: true,
      message: 'Category updated successfully.',
      category: data
    });
  } catch (error) {
    next(error);
  }
}

// DELETE CATEGORY (admin only)
// Refuses to delete a category that items still use, so reports are never
// silently orphaned.
async function deleteCategory(req, res, next) {
  try {
    if (!idSchema.safeParse(req.params.id).success) {
      return sendError(res, 'Invalid category id.');
    }

    const { count, error: countError } = await supabaseAdmin
      .from('items')
      .select('id', { count: 'exact', head: true })
      .eq('category_id', req.params.id);

    if (countError) throw countError;

    if (count > 0) {
      return sendError(
        res,
        `This category is used by ${count} item${count === 1 ? '' : 's'} and cannot be deleted.`,
        409
      );
    }

    const { data, error } = await supabaseAdmin
      .from('categories')
      .delete()
      .eq('id', req.params.id)
      .select('id')
      .maybeSingle();

    if (error) throw error;

    if (!data) return sendError(res, 'Category not found.', 404);

    return res.status(200).json({
      success: true,
      message: 'Category deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory
};
