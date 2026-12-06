<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Validation\ValidationException;

class ProductDesignFile
{
    public const DISK = 'creator_documents';
    public const RULES = ['file', 'max:20480', 'extensions:png,ai,psd,stl'];

    public function validate(UploadedFile $file): string
    {
        $extension = strtolower($file->getClientOriginalExtension());
        if (! $this->matchesFileFormat($file, $extension)) {
            throw ValidationException::withMessages(['templateFile' => '刀模檔內容與副檔名不符，請重新確認檔案。']);
        }

        return $extension;
    }

    private function matchesFileFormat(UploadedFile $file, string $extension): bool
    {
        $header = file_get_contents($file->getPathname(), false, null, 0, 4096);
        if ($header === false) {
            return false;
        }

        // Check format signatures without interpreting or rendering the submitted artwork.
        return match ($extension) {
            'png' => str_starts_with($header, "\x89PNG\r\n\x1a\n\x00\x00\x00\x0dIHDR"),
            'psd' => str_starts_with($header, "8BPS\x00\x01"),
            'ai' => str_starts_with($header, '%PDF-') || str_starts_with($header, '%!PS-Adobe-'),
            'stl' => $this->matchesStl($file, $header),
            default => false,
        };
    }

    private function matchesStl(UploadedFile $file, string $header): bool
    {
        $size = $file->getSize();
        if ($size >= 134) {
            $triangles = unpack('Vcount', substr($header, 80, 4))['count'];
            if ($triangles > 0 && $size === 84 + 50 * $triangles) {
                return true;
            }
        }
        if (! preg_match('/\A\s*solid\b[^\r\n]*\R\s*facet\s+normal\b/i', $header)) {
            return false;
        }

        $tail = file_get_contents($file->getPathname(), false, null, max(0, $size - 4096));

        return is_string($tail) && preg_match('/\r?\n\s*endsolid\b[^\r\n]*\s*\z/i', $tail) === 1;
    }
}
