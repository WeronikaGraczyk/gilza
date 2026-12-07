<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class RefundAllocation extends Model {
    protected $guarded = ['id'];
    public function refund() { return $this->belongsTo(Refund::class); }
    public function paymentAllocation() { return $this->belongsTo(PaymentAllocation::class); }
}