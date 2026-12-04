
const { randomUUID } = require('crypto');
const path = require('path');

const { z } = require('zod');

const { supabaseAdmin } = require('../config/supabase');

const BUCKET = 'campusfind-items';

const itemSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(2000),
  item_type: z.enum(['lost', 'found']),
  category_id: z.string().uuid().nullable().optional(),
  location: z.string().trim().min(2).max(200),
  date_occurred: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
});

const updateItemSchema = itemSchema.partial();

function sendError(res, message, status = 400) {
  return res.status(status).json({
    success: false,
    message
  });
}

function isValidDate(value) {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value;
}

// GET ALL APPROVED ITEMS
async function getItems(req, res, next) {
  try {
    const {
      search,
      item_type,
      category_id,
      page = '1',
      limit = '12'
    } = req.query;

    const pageNumber = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(limit) || 12));

    let query = supabaseAdmin
      .from('items')
      .select(`
        *,
        categories (
          id,
          name
        ),
        item_images (
          id,
          storage_path
        )
      `, { count: 'exact' })
      .eq('status', 'approved')
      .order('created_at', { ascending: false });

    if (item_type && ['lost', 'found'].includes(item_type)) {
      query = query.eq('item_type', item_type);
    }

    if (category_id) {
      if (!z.string().uuid().safeParse(category_id).success) {
        return sendError(res, 'Invalid category id.');
      }
      query = query.eq('category_id', category_id);
    }

    if (search && String(search).trim()) {
      const term = String(search).trim().replace(/[,%()]/g, '');
      if (term) {
        query = query.or(
          `title.ilike.%${term}%,description.ilike.%${term}%,location.ilike.%${term}%`
        );
      }
    }

    const from = (pageNumber - 1) * pageSize;
    const to = from + pageSize - 1;

    const { data, error, count } = await query.range(from, to);

    if (error) throw error;

    return res.status(200).json({
      success: true,
      count,
      page: pageNumber,
      limit: pageSize,
      items: data
    });
  } catch (error) {
    next(error);
  }
}


// GET THE LATEST APPROVED ITEMS (signed-in preview for the home page)
// Capped at 4 on the server so the preview can't be used to page through
// the whole board - full browsing happens on the Browse items page.
async function getLatestItems(req, res, next) {
  try {
    const limit = Math.min(4, Math.max(1, Number(req.query.limit) || 4));

    const { data, error } = await supabaseAdmin
      .from('items')
      .select(`
        *,
        categories (
          id,
          name
        ),
        item_images (
          id,
          storage_path
        )
      `)
      .eq('status', 'approved')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;

    return res.status(200).json({
      success: true,
      count: data.length,
      items: data
    });
  } catch (error) {
    next(error);
  }
}


// GET ONE APPROVED ITEM
async function getItemById(req, res, next) {
  try {
    const { id } = req.params;

    const { data, error } = await supabaseAdmin
      .from('items')
      .select(`
        *,
        categories (
          id,
          name
        ),
        item_images (
          id,
          storage_path
        )
      `)
      .eq('id', id)
      .eq('status', 'approved')
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return sendError(res, 'Item not found.', 404);
    }

    return res.status(200).json({
      success: true,
      item: data
    });
  } catch (error) {
    next(error);
  }
}


// GET ITEMS OWNED BY THE LOGGED-IN USER
async function getMyItems(req, res, next) {
  try {
    const { data, error } = await supabaseAdmin
      .from('items')
      .select(`
        *,
        categories (
          id,
          name
        ),
        item_images (
          id,
          storage_path
        )
      `)
      .eq('owner_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return res.status(200).json({
      success: true,
      count: data.length,
      items: data
    });
  } catch (error) {
    next(error);
  }
}


// CREATE ITEM REPORT
async function createItem(req, res, next) {
  try {
    const validation = itemSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Please check the item details.',
        errors: validation.error.flatten().fieldErrors
      });
    }

    const itemData = validation.data;

    if (!isValidDate(itemData.date_occurred)) {
      return sendError(res, 'Please provide a valid item date.');
    }

    const { data, error } = await supabaseAdmin
      .from('items')
      .insert({
        ...itemData,
        owner_id: req.user.id,
        status: 'approved'
      })
      .select()
      .single();

    if (error) throw error;

    return res.status(201).json({
      success: true,
      message: 'Item report submitted for review.',
      item: data
    });
  } catch (error) {
    next(error);
  }
}


// UPDATE ITEM DETAILS
async function updateItem(req, res, next) {
  try {
    const validation = updateItemSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid item details.',
        errors: validation.error.flatten().fieldErrors
      });
    }

    const updates = validation.data;

    if (Object.keys(updates).length === 0) {
      return sendError(res, 'Provide at least one field to update.');
    }

    if (
      updates.date_occurred &&
      !isValidDate(updates.date_occurred)
    ) {
      return sendError(res, 'Please provide a valid item date.');
    }

    const { data: existing, error: findError } =
      await supabaseAdmin
        .from('items')
        .select('id, owner_id')
        .eq('id', req.params.id)
        .maybeSingle();

    if (findError) throw findError;

    if (!existing) {
      return sendError(res, 'Item not found.', 404);
    }

    if (
      existing.owner_id !== req.user.id &&
      req.user.role !== 'admin'
    ) {
      return sendError(res, 'You cannot edit this item.', 403);
    }

    const { data, error } = await supabaseAdmin
      .from('items')
      .update(updates)
      .eq('id', req.params.id)
      .select()
      .single();

    if (error) throw error;

    return res.status(200).json({
      success: true,
      message: 'Item updated successfully.',
      item: data
    });
  } catch (error) {
    next(error);
  }
}


// DELETE ITEM
async function deleteItem(req, res, next) {
  try {
    const { data: existing, error: findError } =
      await supabaseAdmin
        .from('items')
        .select('id, owner_id')
        .eq('id', req.params.id)
        .maybeSingle();

    if (findError) throw findError;

    if (!existing) {
      return sendError(res, 'Item not found.', 404);
    }

    if (
      existing.owner_id !== req.user.id &&
      req.user.role !== 'admin'
    ) {
      return sendError(res, 'You cannot delete this item.', 403);
    }

    const { data: images, error: imageError } =
      await supabaseAdmin
        .from('item_images')
        .select('storage_path')
        .eq('item_id', req.params.id);

    if (imageError) throw imageError;

    if (images && images.length) {
      const paths = images.map(image => image.storage_path);

      const { error: storageError } =
        await supabaseAdmin.storage
          .from(BUCKET)
          .remove(paths);

      if (storageError) throw storageError;
    }

    const { error } = await supabaseAdmin
      .from('items')
      .delete()
      .eq('id', req.params.id);

    if (error) throw error;

    return res.status(200).json({
      success: true,
      message: 'Item deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
}


// UPLOAD ITEM IMAGE
async function uploadItemImage(req, res, next) {
  try {
    if (!req.file) {
      return sendError(res, 'Please select an image to upload.');
    }

    const { data: item, error: findError } =
      await supabaseAdmin
        .from('items')
        .select('id, owner_id')
        .eq('id', req.params.id)
        .maybeSingle();

    if (findError) throw findError;

    if (!item) {
      return sendError(res, 'Item not found.', 404);
    }

    if (
      item.owner_id !== req.user.id &&
      req.user.role !== 'admin'
    ) {
      return sendError(res, 'You cannot upload images for this item.', 403);
    }

    const extension = path.extname(req.file.originalname).toLowerCase();
    const fileName = `${randomUUID()}${extension}`;
    const storagePath = `${item.owner_id}/${item.id}/${fileName}`;

    const { error: uploadError } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(storagePath, req.file.buffer, {
        contentType: req.file.mimetype,
        upsert: false
      });

    if (uploadError) throw uploadError;

    const { data: image, error: databaseError } =
      await supabaseAdmin
        .from('item_images')
        .insert({
          item_id: item.id,
          storage_path: storagePath
        })
        .select()
        .single();

    if (databaseError) {
      await supabaseAdmin.storage
        .from(BUCKET)
        .remove([storagePath]);

      throw databaseError;
    }

    const { data: publicUrl } = supabaseAdmin.storage
      .from(BUCKET)
      .getPublicUrl(storagePath);

    return res.status(201).json({
      success: true,
      message: 'Image uploaded successfully.',
      image: {
        ...image,
        public_url: publicUrl.publicUrl
      }
    });
  } catch (error) {
    next(error);
  }
}
// MARK AN ITEM AS RECOVERED
async function markItemRecovered(req, res, next) {
  try {
    const { id } = req.params;

    // Find the item
    const { data: item, error: findError } = await supabaseAdmin
      .from('items')
      .select('id, owner_id, item_type, status')
      .eq('id', id)
      .maybeSingle();

    if (findError) throw findError;

    if (!item) {
      return sendError(res, 'Item not found.', 404);
    }

    // Only found items can be recovered
    if (item.item_type !== 'found') {
      return sendError(res, 'Only found items can be marked as recovered.');
    }

    // Only the owner or an administrator can recover an item
    if (
      item.owner_id !== req.user.id &&
      req.user.role !== 'admin'
    ) {
      return sendError(
        res,
        'You are not authorized to mark this item as recovered.',
        403
      );
    }

    // Prevent repeated recovery or recovery of unavailable items
    if (!['approved', 'claimed'].includes(item.status)) {
      return sendError(
        res,
        'This item cannot be marked as recovered in its current status.',
        409
      );
    }

    // Update the item status
    const { data: updatedItem, error: updateError } =
      await supabaseAdmin
        .from('items')
        .update({ status: 'recovered' })
        .eq('id', id)
        .in('status', ['approved', 'claimed'])
        .select()
        .maybeSingle();

    if (updateError) throw updateError;

    if (!updatedItem) {
      return sendError(
        res,
        'The item status has changed. Please refresh and try again.',
        409
      );
    }

    // Find an approved claimant, if one exists
    const { data: approvedClaim, error: claimError } =
      await supabaseAdmin
        .from('claims')
        .select('id, claimant_id')
        .eq('item_id', id)
        .eq('status', 'approved')
        .maybeSingle();

    if (claimError) throw claimError;

    // Notify the approved claimant
    if (approvedClaim) {
      const { error: notificationError } = await supabaseAdmin
        .from('notifications')
        .insert({
          user_id: approvedClaim.claimant_id,
          title: 'Item marked as recovered',
          body: 'The item associated with your approved claim has been marked as recovered.',
          notification_type: 'item_recovered',
          related_item_id: id,
          related_claim_id: approvedClaim.id
        });

      if (notificationError) {
        console.error(
          'Recovery notification failed:',
          notificationError
        );
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Item successfully marked as recovered.',
      item: updatedItem
    });

  } catch (error) {
    next(error);
  }
}

// GET ALL PENDING ITEMS (ADMIN ONLY)
async function getPendingItems(req, res, next) {
  try {
    const pageNumber = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(req.query.limit) || 12));

    const from = (pageNumber - 1) * pageSize;
    const to = from + pageSize - 1;

    const { data, error, count } = await supabaseAdmin
      .from('items')
      .select(`
        *,
        categories (
          id,
          name
        ),
        item_images (
          id,
          storage_path
        )
      `, { count: 'exact' })
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) throw error;

    return res.status(200).json({
      success: true,
      count,
      page: pageNumber,
      limit: pageSize,
      items: data
    });
  } catch (error) {
    next(error);
  }
}


// APPROVE OR REJECT AN ITEM (ADMIN ONLY)
async function reviewItem(req, res, next) {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['approved', 'rejected'].includes(status)) {
      return sendError(
        res,
        'Status must be either approved or rejected.'
      );
    }

    // Check that the item exists and is awaiting review.
    const { data: existing, error: findError } = await supabaseAdmin
      .from('items')
      .select('id, status')
      .eq('id', id)
      .maybeSingle();

    if (findError) throw findError;

    if (!existing) {
      return sendError(res, 'Item not found.', 404);
    }

    if (existing.status !== 'pending') {
      return sendError(
        res,
        'This item has already been reviewed.',
        409
      );
    }

    // Update only if the item is still pending.
    const { data, error } = await supabaseAdmin
      .from('items')
      .update({ status })
      .eq('id', id)
      .eq('status', 'pending')
      .select()
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return sendError(
        res,
        'The item status has changed. Please refresh and try again.',
        409
      );
    }

    return res.status(200).json({
      success: true,
      message: `Item ${status} successfully.`,
      item: data
    });

  } catch (error) {
    next(error);
  }
}
module.exports = {
  getItems,
  getLatestItems,
  getItemById,
  getMyItems,
  createItem,
  updateItem,
  deleteItem,
  uploadItemImage,
  markItemRecovered,
  getPendingItems,
  reviewItem
};
