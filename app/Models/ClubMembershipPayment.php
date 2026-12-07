<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ClubMembershipPayment extends Model
{
    protected $guarded = ['id'];

    protected $casts = [
        'paid_at' => 'date',
    ];

    public function membership()
    {
        return $this->belongsTo(ClubMembership::class, 'club_membership_id');
    }

    public function recordedBy()
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }

    public function feeType()
    {
        return $this->belongsTo(ClubFeeType::class, 'club_fee_type_id');
    }
}