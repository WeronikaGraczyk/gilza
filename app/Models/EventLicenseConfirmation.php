<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class EventLicenseConfirmation extends Model {
    protected $guarded = ['id'];
    protected $casts = [
        'checked_at' => 'datetime',
        'expires_at' => 'datetime',
        'response_data' => 'array',
    ];
    public function event() { return $this->belongsTo(Event::class); }
    public function athlete() { return $this->belongsTo(Athlete::class); }
    public function confirmedBy() { return $this->belongsTo(User::class, 'confirmed_by'); }
}