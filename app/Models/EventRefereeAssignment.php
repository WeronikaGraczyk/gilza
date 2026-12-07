<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class EventRefereeAssignment extends Model {
    protected $guarded = ['id'];
    protected $casts = ['show_on_first_page' => 'boolean'];
    public function event() { return $this->belongsTo(Event::class); }
    public function referee() { return $this->belongsTo(Referee::class); }
    public function refereeFunction() { return $this->belongsTo(RefereeFunction::class); }
}