<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class EventDocumentVersion extends Model {
    protected $guarded = ['id'];
    protected $casts = ['published_at' => 'datetime'];
    public function event() { return $this->belongsTo(Event::class); }
    public function publishedBy() { return $this->belongsTo(User::class, 'published_by'); }
}