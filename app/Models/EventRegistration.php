<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class EventRegistration extends Model {
    protected $guarded = ['id'];
    protected $casts = ['is_referee' => 'boolean'];
    public function event() { return $this->belongsTo(Event::class); }
    public function athlete() { return $this->belongsTo(Athlete::class); }
    public function registeredBy() { return $this->belongsTo(User::class, 'registered_by'); }
    public function starts() { return $this->hasMany(EventStart::class); }
    public function payments() { return $this->hasMany(Payment::class); }
}