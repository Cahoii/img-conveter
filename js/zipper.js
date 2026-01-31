/**
 * Zipper Module
 * Handles creating ZIP files from converted images
 */

const Zipper = {
    /**
     * Create a ZIP file from multiple image blobs
     * @param {Array<{blob: Blob, filename: string}>} files - Array of file objects
     * @param {Function} [onProgress] - Progress callback (0-100)
     * @returns {Promise<Blob>} ZIP file blob
     */
    async createZip(files, onProgress) {
        const zip = new JSZip();

        // Add files to zip
        files.forEach((file, index) => {
            zip.file(file.filename, file.blob);
            if (onProgress) {
                onProgress(Math.round(((index + 1) / files.length) * 50));
            }
        });

        // Generate ZIP file
        const zipBlob = await zip.generateAsync(
            { 
                type: 'blob',
                compression: 'DEFLATE',
                compressionOptions: { level: 6 }
            },
            (metadata) => {
                if (onProgress) {
                    // Second half of progress (50-100)
                    onProgress(50 + Math.round(metadata.percent / 2));
                }
            }
        );

        return zipBlob;
    },

    /**
     * Generate a filename for the ZIP based on current date/time
     * Format: images_YYYY-MM-DD_HH-mm-ss.zip
     * @returns {string} ZIP filename
     */
    generateZipFilename() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        const seconds = String(now.getSeconds()).padStart(2, '0');

        return `images_${year}-${month}-${day}_${hours}-${minutes}-${seconds}.zip`;
    },

    /**
     * Download a blob as a file
     * @param {Blob} blob - The blob to download
     * @param {string} filename - The filename for the download
     */
    downloadBlob(blob, filename) {
        saveAs(blob, filename);
    },

    /**
     * Create and download a ZIP file from converted images
     * @param {Array<{blob: Blob, filename: string}>} files - Array of file objects
     * @param {Function} [onProgress] - Progress callback
     * @returns {Promise<void>}
     */
    async downloadAsZip(files, onProgress) {
        const zipBlob = await this.createZip(files, onProgress);
        const filename = this.generateZipFilename();
        this.downloadBlob(zipBlob, filename);
        return filename;
    },

    /**
     * Download a single image file
     * @param {Blob} blob - Image blob
     * @param {string} filename - Filename
     */
    downloadSingleImage(blob, filename) {
        saveAs(blob, filename);
    }
};

// Export for use in other modules
window.Zipper = Zipper;
