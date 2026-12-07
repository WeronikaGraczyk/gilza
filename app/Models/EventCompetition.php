<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class EventCompetition extends Model {
    protected $guarded = ['id'];
    protected $casts = ['configuration_snapshot' => 'array'];
    public function event() { return $this->belongsTo(Event::class); }
    public function competition() { return $this->belongsTo(Competition::class); }
    public function starts() { return $this->hasMany(EventStart::class); }
}