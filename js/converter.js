/**
 * Image Converter Module
 * Handles image format conversion and quality adjustment
 */

const ImageConverter = {
    /**
     * Supported output formats
     */
    formats: {
        jpeg: { mimeType: 'image/jpeg', extension: '.jpg' },
        png: { mimeType: 'image/png', extension: '.png' },
        webp: { mimeType: 'image/webp', extension: '.webp' }
    },

    /**
     * Load an image file and return an Image element
     * @param {File} file - The image file to load
     * @returns {Promise<HTMLImageElement>}
     */
    loadImage(file) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                URL.revokeObjectURL(img.src);
                resolve(img);
            };
            img.onerror = () => {
                URL.revokeObjectURL(img.src);
                reject(new Error(`Failed to load image: ${file.name}`));
            };
            img.src = URL.createObjectURL(file);
        });
    },

    /**
     * Get the original format of a file
     * @param {File} file - The image file
     * @returns {string} Format name (jpeg, png, webp, gif, etc.)
     */
    getOriginalFormat(file) {
        const mimeType = file.type.toLowerCase();
        if (mimeType.includes('jpeg') || mimeType.includes('jpg')) return 'jpeg';
        if (mimeType.includes('png')) return 'png';
        if (mimeType.includes('webp')) return 'webp';
        if (mimeType.includes('gif')) return 'gif';
        if (mimeType.includes('bmp')) return 'bmp';
        if (mimeType.includes('tiff')) return 'tiff';
        return 'unknown';
    },

    /**
     * Convert an image to the specified format and quality
     * @param {File} file - The original image file
     * @param {Object} options - Conversion options
     * @param {string} options.format - Target format (jpeg, png, webp, or 'original')
     * @param {number} options.quality - Quality from 0 to 1 (for jpeg/webp)
     * @param {number} [options.width] - Optional target width
     * @param {number} [options.height] - Optional target height
     * @param {boolean} [options.keepAspectRatio] - Keep aspect ratio when resizing
     * @returns {Promise<{blob: Blob, width: number, height: number}>}
     */
    async convert(file, options) {
        const { format, quality, width, height, keepAspectRatio = true } = options;

        // Load the image
        const img = await this.loadImage(file);

        // Calculate dimensions
        let targetWidth = width || img.naturalWidth;
        let targetHeight = height || img.naturalHeight;

        if (width && height && keepAspectRatio) {
            const aspectRatio = img.naturalWidth / img.naturalHeight;
            if (width / height > aspectRatio) {
                targetWidth = Math.round(height * aspectRatio);
                targetHeight = height;
            } else {
                targetWidth = width;
                targetHeight = Math.round(width / aspectRatio);
            }
        } else if (width && !height && keepAspectRatio) {
            targetHeight = Math.round(width / (img.naturalWidth / img.naturalHeight));
        } else if (!width && height && keepAspectRatio) {
            targetWidth = Math.round(height * (img.naturalWidth / img.naturalHeight));
        }

        // Create canvas
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');

        // Fill with white background for JPEG (no transparency support)
        const targetFormat = format === 'original' ? this.getOriginalFormat(file) : format;
        if (targetFormat === 'jpeg') {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, targetWidth, targetHeight);
        }

        // Draw image
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        // Convert to blob
        const formatInfo = this.formats[targetFormat] || this.formats.jpeg;
        const blob = await this.canvasToBlob(canvas, formatInfo.mimeType, quality);

        return {
            blob,
            width: targetWidth,
            height: targetHeight
        };
    },

    /**
     * Convert canvas to blob
     * @param {HTMLCanvasElement} canvas 
     * @param {string} mimeType 
     * @param {number} quality 
     * @returns {Promise<Blob>}
     */
    canvasToBlob(canvas, mimeType, quality) {
        return new Promise((resolve, reject) => {
            canvas.toBlob(
                (blob) => {
                    if (blob) {
                        resolve(blob);
                    } else {
                        reject(new Error('Failed to convert canvas to blob'));
                    }
                },
                mimeType,
                quality
            );
        });
    },

    /**
     * Get file extension for a format
     * @param {string} format - Format name
     * @returns {string} File extension
     */
    getExtension(format) {
        return this.formats[format]?.extension || '.jpg';
    },

    /**
     * Generate new filename with the target format extension
     * @param {string} originalName - Original filename
     * @param {string} format - Target format
     * @returns {string} New filename
     */
    generateFilename(originalName, format) {
        const baseName = originalName.replace(/\.[^/.]+$/, '');
        const extension = this.getExtension(format);
        return `${baseName}${extension}`;
    },

    /**
     * Estimate the output size before full conversion
     * Uses a smaller quality sample for quick estimation
     * @param {File} file 
     * @param {Object} options 
     * @returns {Promise<number>} Estimated size in bytes
     */
    async estimateSize(file, options) {
        try {
            const result = await this.convert(file, options);
            return result.blob.size;
        } catch (error) {
            console.error('Error estimating size:', error);
            return file.size;
        }
    },

    /**
     * Create a preview URL for a blob
     * @param {Blob} blob 
     * @returns {string} Object URL
     */
    createPreviewURL(blob) {
        return URL.createObjectURL(blob);
    },

    /**
     * Revoke a preview URL to free memory
     * @param {string} url 
     */
    revokePreviewURL(url) {
        URL.revokeObjectURL(url);
    }
};

// Export for use in other modules
window.ImageConverter = ImageConverter;
