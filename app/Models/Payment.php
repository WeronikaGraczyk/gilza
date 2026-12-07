<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class Payment extends Model {
    protected $guarded = ['id'];
    protected $casts = ['paid_at' => 'datetime'];
    public function registration() { return $this->belongsTo(EventRegistration::class, 'event_registration_id'); }
    public function recordedBy() { return $this->belongsTo(User::class, 'recorded_by'); }
    public function allocations() { return $this->hasMany(PaymentAllocation::class); }
    public function refunds() { return $this->hasMany(Refund::class); }
}