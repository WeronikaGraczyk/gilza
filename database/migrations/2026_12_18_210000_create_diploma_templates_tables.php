<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('diploma_templates', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120)->unique();
            $table->string('description', 500)->nullable();
            $table->json('layout');
            $table->boolean('is_system')->default(false);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('event_diploma_templates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->unique()->constrained()->cascadeOnDelete();
            $table->foreignId('template_id')->nullable()->constrained('diploma_templates')->nullOnDelete();
            $table->string('template_name', 120);
            $table->unsignedInteger('template_version')->default(1);
            $table->json('template_snapshot');
            $table->foreignId('assigned_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        $templates = [
            [
                'name' => 'Klasyczny',
                'description' => 'Wyważony, tradycyjny układ dyplomu.',
                'layout' => [
                    ['id'=>'e1','type'=>'field','key'=>'brand','x'=>20,'y'=>18,'width'=>170,'fontSize'=>12,'fontFamily'=>'DejaVu Sans','fontWeight'=>'bold','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e2','type'=>'field','key'=>'diploma_title','x'=>15,'y'=>52,'width'=>180,'fontSize'=>34,'fontFamily'=>'DejaVu Serif','fontWeight'=>'bold','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e3','type'=>'field','key'=>'subtitle','x'=>15,'y'=>70,'width'=>180,'fontSize'=>14,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e4','type'=>'field','key'=>'recipient_prefix','x'=>15,'y'=>105,'width'=>180,'fontSize'=>14,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e5','type'=>'field','key'=>'full_name','x'=>15,'y'=>119,'width'=>180,'fontSize'=>25,'fontFamily'=>'DejaVu Serif','fontWeight'=>'bold','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e6','type'=>'field','key'=>'place','x'=>15,'y'=>151,'width'=>180,'fontSize'=>34,'fontFamily'=>'DejaVu Serif','fontWeight'=>'bold','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e7','type'=>'field','key'=>'competition_prefix','x'=>15,'y'=>181,'width'=>180,'fontSize'=>13,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e8','type'=>'field','key'=>'competition_name','x'=>15,'y'=>195,'width'=>180,'fontSize'=>18,'fontFamily'=>'DejaVu Sans','fontWeight'=>'bold','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e9','type'=>'field','key'=>'event_name','x'=>15,'y'=>221,'width'=>180,'fontSize'=>16,'fontFamily'=>'DejaVu Sans','fontWeight'=>'bold','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e10','type'=>'field','key'=>'event_details','x'=>15,'y'=>232,'width'=>180,'fontSize'=>10,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e11','type'=>'field','key'=>'signature_organizer','x'=>15,'y'=>263,'width'=>82,'fontSize'=>10,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e12','type'=>'field','key'=>'signature_organizer_label','x'=>15,'y'=>276,'width'=>82,'fontSize'=>9,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e13','type'=>'field','key'=>'signature_referee','x'=>113,'y'=>263,'width'=>82,'fontSize'=>10,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e14','type'=>'field','key'=>'signature_referee_label','x'=>113,'y'=>276,'width'=>82,'fontSize'=>9,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                ],
            ],
            [
                'name' => 'Nowoczesny',
                'description' => 'Duża typografia i oszczędny układ.',
                'layout' => [
                    ['id'=>'e1','type'=>'field','key'=>'brand','x'=>15,'y'=>18,'width'=>180,'fontSize'=>11,'fontFamily'=>'DejaVu Sans','fontWeight'=>'bold','italic'=>false,'align'=>'left','color'=>'#000000'],
                    ['id'=>'e2','type'=>'field','key'=>'diploma_title','x'=>15,'y'=>58,'width'=>180,'fontSize'=>42,'fontFamily'=>'DejaVu Sans','fontWeight'=>'bold','italic'=>false,'align'=>'left','color'=>'#000000'],
                    ['id'=>'e3','type'=>'field','key'=>'subtitle','x'=>15,'y'=>77,'width'=>180,'fontSize'=>13,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'left','color'=>'#000000'],
                    ['id'=>'e4','type'=>'field','key'=>'recipient_prefix','x'=>15,'y'=>116,'width'=>180,'fontSize'=>13,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'left','color'=>'#000000'],
                    ['id'=>'e5','type'=>'field','key'=>'full_name','x'=>15,'y'=>130,'width'=>180,'fontSize'=>27,'fontFamily'=>'DejaVu Sans','fontWeight'=>'bold','italic'=>false,'align'=>'left','color'=>'#000000'],
                    ['id'=>'e6','type'=>'field','key'=>'place','x'=>15,'y'=>166,'width'=>180,'fontSize'=>38,'fontFamily'=>'DejaVu Sans','fontWeight'=>'bold','italic'=>false,'align'=>'left','color'=>'#000000'],
                    ['id'=>'e7','type'=>'field','key'=>'competition_prefix','x'=>15,'y'=>204,'width'=>180,'fontSize'=>12,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'left','color'=>'#000000'],
                    ['id'=>'e8','type'=>'field','key'=>'competition_name','x'=>15,'y'=>217,'width'=>180,'fontSize'=>18,'fontFamily'=>'DejaVu Sans','fontWeight'=>'bold','italic'=>false,'align'=>'left','color'=>'#000000'],
                    ['id'=>'e9','type'=>'field','key'=>'event_name','x'=>15,'y'=>241,'width'=>180,'fontSize'=>14,'fontFamily'=>'DejaVu Sans','fontWeight'=>'bold','italic'=>false,'align'=>'left','color'=>'#000000'],
                    ['id'=>'e10','type'=>'field','key'=>'event_details','x'=>15,'y'=>252,'width'=>180,'fontSize'=>10,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'left','color'=>'#000000'],
                    ['id'=>'e11','type'=>'field','key'=>'signature_organizer','x'=>15,'y'=>271,'width'=>82,'fontSize'=>9,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e12','type'=>'field','key'=>'signature_organizer_label','x'=>15,'y'=>282,'width'=>82,'fontSize'=>8,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e13','type'=>'field','key'=>'signature_referee','x'=>113,'y'=>271,'width'=>82,'fontSize'=>9,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e14','type'=>'field','key'=>'signature_referee_label','x'=>113,'y'=>282,'width'=>82,'fontSize'=>8,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                ],
            ],
            [
                'name' => 'Sportowy',
                'description' => 'Mocne wyróżnienie miejsca i zawodnika.',
                'layout' => [
                    ['id'=>'e1','type'=>'field','key'=>'brand','x'=>15,'y'=>20,'width'=>180,'fontSize'=>12,'fontFamily'=>'DejaVu Sans','fontWeight'=>'bold','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e2','type'=>'field','key'=>'diploma_title','x'=>15,'y'=>45,'width'=>180,'fontSize'=>32,'fontFamily'=>'DejaVu Sans','fontWeight'=>'bold','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e3','type'=>'field','key'=>'subtitle','x'=>15,'y'=>62,'width'=>180,'fontSize'=>13,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>true,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e4','type'=>'field','key'=>'recipient_prefix','x'=>15,'y'=>99,'width'=>180,'fontSize'=>13,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e5','type'=>'field','key'=>'full_name','x'=>15,'y'=>114,'width'=>180,'fontSize'=>26,'fontFamily'=>'DejaVu Sans','fontWeight'=>'bold','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e6','type'=>'field','key'=>'place','x'=>15,'y'=>151,'width'=>180,'fontSize'=>46,'fontFamily'=>'DejaVu Sans','fontWeight'=>'bold','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e7','type'=>'field','key'=>'competition_prefix','x'=>15,'y'=>191,'width'=>180,'fontSize'=>13,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e8','type'=>'field','key'=>'competition_name','x'=>15,'y'=>205,'width'=>180,'fontSize'=>19,'fontFamily'=>'DejaVu Sans','fontWeight'=>'bold','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e9','type'=>'field','key'=>'event_name','x'=>15,'y'=>233,'width'=>180,'fontSize'=>15,'fontFamily'=>'DejaVu Sans','fontWeight'=>'bold','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e10','type'=>'field','key'=>'event_details','x'=>15,'y'=>245,'width'=>180,'fontSize'=>10,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e11','type'=>'field','key'=>'signature_organizer','x'=>15,'y'=>269,'width'=>82,'fontSize'=>9,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e12','type'=>'field','key'=>'signature_organizer_label','x'=>15,'y'=>280,'width'=>82,'fontSize'=>8,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e13','type'=>'field','key'=>'signature_referee','x'=>113,'y'=>269,'width'=>82,'fontSize'=>9,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                    ['id'=>'e14','type'=>'field','key'=>'signature_referee_label','x'=>113,'y'=>280,'width'=>82,'fontSize'=>8,'fontFamily'=>'DejaVu Sans','fontWeight'=>'normal','italic'=>false,'align'=>'center','color'=>'#000000'],
                ],
            ],
        ];

        foreach ($templates as $template) {
            DB::table('diploma_templates')->insert([
                'name' => $template['name'],
                'description' => $template['description'],
                'layout' => json_encode(['elements' => $template['layout']], JSON_UNESCAPED_UNICODE),
                'is_system' => true,
                'created_by' => null,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('event_diploma_templates');
        Schema::dropIfExists('diploma_templates');
    }
};
