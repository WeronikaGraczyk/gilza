<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class EventStart extends Model {
    protected $guarded = ['id'];
    protected $casts = ['is_free' => 'boolean', 'withdrawn_at' => 'datetime'];
    public function registration() { return $this->belongsTo(EventRegistration::class, 'event_registration_id'); }
    public function eventCompetition() { return $this->belongsTo(EventCompetition::class); }
    public function paymentAllocations() { return $this->hasMany(PaymentAllocation::class); }
    public function result() { return $this->hasOne(Result::class); }
    public function poperResult() { return $this->hasOne(PoperResult::class); }
    public function scorecard() { return $this->hasOne(Scorecard::class); }
}