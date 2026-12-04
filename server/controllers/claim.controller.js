
const { z } = require('zod');
const { supabaseAdmin } = require('../config/supabase');

// Validation for a new claim
const createClaimSchema = z.object({
  item_id: z.string().uuid('A valid item ID is required'),
  proof_description: z
    .string()
    .trim()
    .min(10, 'Please provide at least 10 characters describing your proof')
    .max(2000, 'Proof description is too long')
});

// Validation for approving or rejecting a claim
const reviewClaimSchema = z.object({
  status: z.enum(['approved', 'rejected'])
});

// Helper for sending database errors to the error handler
function handleDatabaseError(error, next) {
  console.error('Claim database error:', error);
  return next(error);
}

// 1. Submit a claim
exports.createClaim = async (req, res, next) => {
  try {
    const validation = createClaimSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Invalid claim information',
        errors: validation.error.flatten()
      });
    }

    const { item_id, proof_description } = validation.data;

    // Find the item being claimed
    const { data: item, error: itemError } = await supabaseAdmin
      .from('items')
      .select('id, owner_id, item_type, status')
      .eq('id', item_id)
      .maybeSingle();

    if (itemError) {
      return handleDatabaseError(itemError, next);
    }

    if (!item || item.status !== 'approved' || item.item_type !== 'found') {
      return res.status(404).json({
        success: false,
        message: 'This found item is not available for claims'
      });
    }

    // Students cannot claim their own items
    if (item.owner_id === req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'You cannot submit a claim for your own item'
      });
    }

    // Prevent another pending or approved claim by the same student
    const { data: existingClaims, error: existingError } =
      await supabaseAdmin
        .from('claims')
        .select('id, status')
        .eq('item_id', item_id)
        .eq('claimant_id', req.user.id)
        .in('status', ['pending', 'approved'])
        .limit(1);

    if (existingError) {
      return handleDatabaseError(existingError, next);
    }

    if (existingClaims && existingClaims.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'You already have a pending or approved claim for this item'
      });
    }

    // Create the claim
    const { data: claim, error: createError } = await supabaseAdmin
      .from('claims')
      .insert({
        item_id,
        claimant_id: req.user.id,
        proof_description,
        status: 'pending'
      })
      .select()
      .single();

    if (createError) {
      return handleDatabaseError(createError, next);
    }
    // Notify the item owner
await createNotification({
  user_id: item.owner_id,
  title: 'New claim received',
  body: 'Someone has submitted a claim for your found item.',
  notification_type: 'claim_submitted',
  related_item_id: item.id,
  related_claim_id: claim.id
});

    return res.status(201).json({
      success: true,
      message: 'Claim submitted successfully',
      claim
    });

  } catch (error) {
    next(error);
  }
};


// 2. View claims submitted by the logged-in student
exports.getMyClaims = async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('claims')
      .select('*')
      .eq('claimant_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) {
      return handleDatabaseError(error, next);
    }

    return res.status(200).json({
      success: true,
      count: data.length,
      claims: data
    });

  } catch (error) {
    next(error);
  }
};


// 3. View claims submitted against the user's items
exports.getClaimsForMyItems = async (req, res, next) => {
  try {
    let query = supabaseAdmin
      .from('claims')
      .select('*')
      .order('created_at', { ascending: false });

    // Administrators can view all claims
    if (req.user.role !== 'admin') {
      const { data: items, error: itemsError } = await supabaseAdmin
        .from('items')
        .select('id')
        .eq('owner_id', req.user.id);

      if (itemsError) {
        return handleDatabaseError(itemsError, next);
      }

      const itemIds = items.map(item => item.id);

      if (itemIds.length === 0) {
        return res.status(200).json({
          success: true,
          count: 0,
          claims: []
        });
      }

      query = query.in('item_id', itemIds);
    }

    const { data, error } = await query;

    if (error) {
      return handleDatabaseError(error, next);
    }

    return res.status(200).json({
      success: true,
      count: data.length,
      claims: data
    });

  } catch (error) {
    next(error);
  }
};


// 4. Approve or reject a claim
exports.reviewClaim = async (req, res, next) => {
  try {
    const validation = reviewClaimSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: 'Status must be approved or rejected',
        errors: validation.error.flatten()
      });
    }

    const { status } = validation.data;
    const { id } = req.params;

    // Find the claim
    const { data: claim, error: claimError } = await supabaseAdmin
      .from('claims')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (claimError) {
      return handleDatabaseError(claimError, next);
    }

    if (!claim) {
      return res.status(404).json({
        success: false,
        message: 'Claim not found'
      });
    }

    // A claim can only be reviewed once
    if (claim.status !== 'pending') {
      return res.status(409).json({
        success: false,
        message: 'This claim has already been reviewed'
      });
    }

    // Find the item associated with this claim
    const { data: item, error: itemError } = await supabaseAdmin
      .from('items')
      .select('id, owner_id')
      .eq('id', claim.item_id)
      .maybeSingle();

    if (itemError) {
      return handleDatabaseError(itemError, next);
    }

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'The item associated with this claim was not found'
      });
    }

    // Only the item owner or an administrator can review
    const isAdmin = req.user.role === 'admin';
    const isOwner = item.owner_id === req.user.id;

    if (!isAdmin && !isOwner) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to review this claim'
      });
    }

    // A claimant cannot review their own claim
    if (claim.claimant_id === req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'You cannot review your own claim'
      });
    }

    // Prevent approving multiple claims for the same item
    if (status === 'approved') {
      const { data: approvedClaims, error: approvedError } =
        await supabaseAdmin
          .from('claims')
          .select('id')
          .eq('item_id', claim.item_id)
          .eq('status', 'approved')
          .limit(1);

      if (approvedError) {
        return handleDatabaseError(approvedError, next);
      }

      if (approvedClaims && approvedClaims.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Another claim has already been approved for this item'
        });
      }
    }

    // Save the review
    const { data: updatedClaim, error: updateError } = await supabaseAdmin
      .from('claims')
      .update({
        status,
        reviewed_by: req.user.id,
        reviewed_at: new Date().toISOString()
      })
      .eq('id', id)
      .eq('status', 'pending')
      .select()
      .maybeSingle();

    if (updateError) {
      return handleDatabaseError(updateError, next);
    }

    if (!updatedClaim) {
      return res.status(409).json({
        success: false,
        message: 'This claim has already been reviewed'
      });
    }
    // Notify the student who submitted the claim
await createNotification({
  user_id: claim.claimant_id,
  title: status === 'approved'
    ? 'Claim approved'
    : 'Claim rejected',
  body: status === 'approved'
    ? 'Your claim has been approved. Please contact the item owner to arrange collection.'
    : 'Your claim was not approved. Please review your claim details.',
  notification_type: status === 'approved'
    ? 'claim_approved'
    : 'claim_rejected',
  related_item_id: claim.item_id,
  related_claim_id: claim.id
});

    return res.status(200).json({
      success: true,
      message: `Claim ${status} successfully`,
      claim: updatedClaim
    });

  } catch (error) {
    next(error);
  }
};

// Create an in-app notification
async function createNotification({
  user_id,
  title,
  body,
  notification_type,
  related_item_id,
  related_claim_id
}) {
  try {
    const { error } = await supabaseAdmin
      .from('notifications')
      .insert({
        user_id,
        title,
        body,
        notification_type,
        related_item_id,
        related_claim_id
      });

    if (error) {
      console.error('Notification creation failed:', error);
    }
  } catch (error) {
    console.error('Notification error:', error);
  }
}