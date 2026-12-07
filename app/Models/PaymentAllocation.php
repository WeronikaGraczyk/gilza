<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class PaymentAllocation extends Model {
    protected $guarded = ['id'];
    public function payment() { return $this->belongsTo(Payment::class); }
    public function eventStart() { return $this->belongsTo(EventStart::class); }
    public function refundAllocations() { return $this->hasMany(RefundAllocation::class); }
}