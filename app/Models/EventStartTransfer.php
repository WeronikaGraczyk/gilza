<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EventStartTransfer extends Model
{
    protected $fillable = [
        'old_start_id',
        'new_start_id',
        'from_registration_id',
        'to_registration_id',
        'from_event_competition_id',
        'to_event_competition_id',
        'from_scorecard_code',
        'to_scorecard_code',
        'transferred_by',
        'transferred_at',
        'reason',
    ];

    protected $casts = [
        'transferred_at' => 'datetime',
    ];

    public function oldStart(): BelongsTo
    {
        return $this->belongsTo(EventStart::class, 'old_start_id');
    }

    public function newStart(): BelongsTo
    {
        return $this->belongsTo(EventStart::class, 'new_start_id');
    }

    public function fromRegistration(): BelongsTo
    {
        return $this->belongsTo(EventRegistration::class, 'from_registration_id');
    }

    public function toRegistration(): BelongsTo
    {
        return $this->belongsTo(EventRegistration::class, 'to_registration_id');
    }

    public function fromEventCompetition(): BelongsTo
    {
        return $this->belongsTo(EventCompetition::class, 'from_event_competition_id');
    }

    public function toEventCompetition(): BelongsTo
    {
        return $this->belongsTo(EventCompetition::class, 'to_event_competition_id');
    }

    public function transferredBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'transferred_by');
    }
}