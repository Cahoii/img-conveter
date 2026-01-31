/**
 * Main Application Module
 * Handles UI interactions and orchestrates the conversion process
 */

class ImageConverterApp {
    constructor() {
        // Image storage
        this.images = new Map(); // id -> { file, previewUrl, convertedBlob, convertedUrl, status }
        this.nextId = 1;

        // DOM Elements
        this.elements = {
            uploadArea: document.getElementById('uploadArea'),
            fileInput: document.getElementById('fileInput'),
            controlsSection: document.getElementById('controlsSection'),
            formatSelect: document.getElementById('formatSelect'),
            qualitySlider: document.getElementById('qualitySlider'),
            qualityValue: document.getElementById('qualityValue'),
            resizeCheckbox: document.getElementById('resizeCheckbox'),
            resizeOptions: document.getElementById('resizeOptions'),
            resizeWidth: document.getElementById('resizeWidth'),
            resizeHeight: document.getElementById('resizeHeight'),
            keepAspectRatio: document.getElementById('keepAspectRatio'),
            convertBtn: document.getElementById('convertBtn'),
            downloadBtn: document.getElementById('downloadBtn'),
            clearBtn: document.getElementById('clearBtn'),
            progressSection: document.getElementById('progressSection'),
            progressFill: document.getElementById('progressFill'),
            progressText: document.getElementById('progressText'),
            statsSection: document.getElementById('statsSection'),
            originalSize: document.getElementById('originalSize'),
            convertedSize: document.getElementById('convertedSize'),
            savedSize: document.getElementById('savedSize'),
            imagesSection: document.getElementById('imagesSection'),
            imagesGrid: document.getElementById('imagesGrid'),
            imageCount: document.getElementById('imageCount')
        };

        this.init();
    }

    init() {
        this.bindEvents();
    }

    bindEvents() {
        // File input change
        this.elements.fileInput.addEventListener('change', (e) => {
            this.handleFiles(e.target.files);
        });

        // Drag and drop
        this.elements.uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            this.elements.uploadArea.classList.add('dragover');
        });

        this.elements.uploadArea.addEventListener('dragleave', () => {
            this.elements.uploadArea.classList.remove('dragover');
        });

        this.elements.uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            this.elements.uploadArea.classList.remove('dragover');
            this.handleFiles(e.dataTransfer.files);
        });

        // Click on upload area
        this.elements.uploadArea.addEventListener('click', (e) => {
            if (e.target !== this.elements.fileInput) {
                this.elements.fileInput.click();
            }
        });

        // Quality slider
        this.elements.qualitySlider.addEventListener('input', (e) => {
            this.elements.qualityValue.textContent = e.target.value;
        });

        // Resize checkbox
        this.elements.resizeCheckbox.addEventListener('change', (e) => {
            this.elements.resizeOptions.classList.toggle('visible', e.target.checked);
        });

        // Convert button
        this.elements.convertBtn.addEventListener('click', () => {
            this.convertAll();
        });

        // Download button
        this.elements.downloadBtn.addEventListener('click', () => {
            this.downloadAll();
        });

        // Clear button
        this.elements.clearBtn.addEventListener('click', () => {
            this.clearAll();
        });

        // Format change - update estimates
        this.elements.formatSelect.addEventListener('change', () => {
            this.updateEstimates();
        });

        // Quality change - update estimates (debounced)
        let qualityTimeout;
        this.elements.qualitySlider.addEventListener('input', () => {
            clearTimeout(qualityTimeout);
            qualityTimeout = setTimeout(() => {
                this.updateEstimates();
            }, 300);
        });
    }

    /**
     * Handle uploaded files
     * @param {FileList} files 
     */
    handleFiles(files) {
        const imageFiles = Array.from(files).filter(file => 
            file.type.startsWith('image/')
        );

        if (imageFiles.length === 0) {
            alert('Vui lòng chọn file ảnh!');
            return;
        }

        imageFiles.forEach(file => {
            this.addImage(file);
        });

        this.updateUI();
        this.updateEstimates();
    }

    /**
     * Add an image to the list
     * @param {File} file 
     */
    addImage(file) {
        const id = this.nextId++;
        const previewUrl = URL.createObjectURL(file);

        this.images.set(id, {
            file,
            previewUrl,
            convertedBlob: null,
            convertedUrl: null,
            estimatedSize: null,
            status: 'pending' // pending, processing, done, error
        });

        this.renderImageCard(id);
    }

    /**
     * Render an image card
     * @param {number} id 
     */
    renderImageCard(id) {
        const imageData = this.images.get(id);
        if (!imageData) return;

        const card = document.createElement('div');
        card.className = 'image-card';
        card.id = `image-${id}`;

        card.innerHTML = `
            <button class="image-remove" data-id="${id}" title="Xóa">×</button>
            <img src="${imageData.previewUrl}" alt="${imageData.file.name}" class="image-preview">
            <div class="image-info">
                <div class="image-name" title="${imageData.file.name}">${imageData.file.name}</div>
                <div class="image-details">
                    <div class="image-size">
                        <span class="size-original">Gốc: ${this.formatSize(imageData.file.size)}</span>
                        <span class="size-converted" id="size-${id}">--</span>
                    </div>
                </div>
                <div class="image-status" id="status-${id}">
                    <span class="status-icon">⏳</span>
                    <span class="status-text status-pending">Chờ xử lý</span>
                </div>
            </div>
        `;

        // Remove button event
        card.querySelector('.image-remove').addEventListener('click', (e) => {
            e.stopPropagation();
            this.removeImage(id);
        });

        this.elements.imagesGrid.appendChild(card);
    }

    /**
     * Remove an image
     * @param {number} id 
     */
    removeImage(id) {
        const imageData = this.images.get(id);
        if (imageData) {
            URL.revokeObjectURL(imageData.previewUrl);
            if (imageData.convertedUrl) {
                URL.revokeObjectURL(imageData.convertedUrl);
            }
        }

        this.images.delete(id);
        document.getElementById(`image-${id}`)?.remove();
        this.updateUI();
        this.updateStats();
    }

    /**
     * Clear all images
     */
    clearAll() {
        this.images.forEach((imageData) => {
            URL.revokeObjectURL(imageData.previewUrl);
            if (imageData.convertedUrl) {
                URL.revokeObjectURL(imageData.convertedUrl);
            }
        });

        this.images.clear();
        this.elements.imagesGrid.innerHTML = '';
        this.updateUI();
    }

    /**
     * Update UI visibility based on image count
     */
    updateUI() {
        const hasImages = this.images.size > 0;
        const hasConverted = Array.from(this.images.values()).some(img => img.status === 'done');

        this.elements.controlsSection.classList.toggle('visible', hasImages);
        this.elements.imagesSection.classList.toggle('visible', hasImages);
        this.elements.statsSection.classList.toggle('visible', hasImages);
        this.elements.imageCount.textContent = this.images.size;
        this.elements.convertBtn.disabled = !hasImages;
        this.elements.downloadBtn.disabled = !hasConverted;
    }

    /**
     * Update size estimates for all images
     */
    async updateEstimates() {
        const options = this.getConversionOptions();

        for (const [id, imageData] of this.images) {
            try {
                const estimatedSize = await ImageConverter.estimateSize(imageData.file, options);
                imageData.estimatedSize = estimatedSize;

                const sizeElement = document.getElementById(`size-${id}`);
                if (sizeElement) {
                    sizeElement.textContent = `→ ${this.formatSize(estimatedSize)}`;
                    sizeElement.classList.toggle('larger', estimatedSize > imageData.file.size);
                }
            } catch (error) {
                console.error(`Error estimating size for ${imageData.file.name}:`, error);
            }
        }

        this.updateStats();
    }

    /**
     * Get current conversion options from UI
     * @returns {Object}
     */
    getConversionOptions() {
        const format = this.elements.formatSelect.value;
        const quality = parseInt(this.elements.qualitySlider.value) / 100;
        const resize = this.elements.resizeCheckbox.checked;
        const width = resize ? parseInt(this.elements.resizeWidth.value) || null : null;
        const height = resize ? parseInt(this.elements.resizeHeight.value) || null : null;
        const keepAspectRatio = this.elements.keepAspectRatio.checked;

        return { format, quality, width, height, keepAspectRatio };
    }

    /**
     * Convert all images
     */
    async convertAll() {
        const options = this.getConversionOptions();
        const total = this.images.size;
        let completed = 0;

        this.showProgress();
        this.elements.convertBtn.disabled = true;

        for (const [id, imageData] of this.images) {
            try {
                this.updateImageStatus(id, 'processing', '🔄', 'Đang xử lý...');

                // Determine target format
                const targetFormat = options.format === 'original' 
                    ? ImageConverter.getOriginalFormat(imageData.file) 
                    : options.format;

                // Convert
                const result = await ImageConverter.convert(imageData.file, {
                    ...options,
                    format: targetFormat
                });

                // Store result
                if (imageData.convertedUrl) {
                    URL.revokeObjectURL(imageData.convertedUrl);
                }
                imageData.convertedBlob = result.blob;
                imageData.convertedUrl = URL.createObjectURL(result.blob);
                imageData.convertedFilename = ImageConverter.generateFilename(
                    imageData.file.name, 
                    targetFormat
                );
                imageData.status = 'done';

                // Update UI
                this.updateImageStatus(id, 'done', '✅', 'Hoàn thành');
                const sizeElement = document.getElementById(`size-${id}`);
                if (sizeElement) {
                    sizeElement.textContent = `→ ${this.formatSize(result.blob.size)}`;
                    sizeElement.classList.toggle('larger', result.blob.size > imageData.file.size);
                }

            } catch (error) {
                console.error(`Error converting ${imageData.file.name}:`, error);
                imageData.status = 'error';
                this.updateImageStatus(id, 'error', '❌', 'Lỗi');
            }

            completed++;
            this.updateProgress(Math.round((completed / total) * 100), `Đang xử lý ${completed}/${total}...`);
        }

        this.hideProgress();
        this.updateUI();
        this.updateStats();
    }

    /**
     * Download all converted images as ZIP
     */
    async downloadAll() {
        const convertedImages = Array.from(this.images.values())
            .filter(img => img.status === 'done' && img.convertedBlob);

        if (convertedImages.length === 0) {
            alert('Không có ảnh nào đã được chuyển đổi!');
            return;
        }

        this.showProgress();
        this.elements.downloadBtn.disabled = true;

        try {
            const files = convertedImages.map(img => ({
                blob: img.convertedBlob,
                filename: img.convertedFilename
            }));

            const filename = await Zipper.downloadAsZip(files, (progress) => {
                this.updateProgress(progress, `Đang tạo file ZIP... ${progress}%`);
            });

            this.updateProgress(100, `Đã tải về: ${filename}`);
            setTimeout(() => this.hideProgress(), 2000);

        } catch (error) {
            console.error('Error creating ZIP:', error);
            alert('Có lỗi xảy ra khi tạo file ZIP!');
            this.hideProgress();
        }

        this.elements.downloadBtn.disabled = false;
    }

    /**
     * Update image status display
     */
    updateImageStatus(id, status, icon, text) {
        const statusElement = document.getElementById(`status-${id}`);
        if (statusElement) {
            statusElement.innerHTML = `
                <span class="status-icon ${status === 'processing' ? 'spinning' : ''}">${icon}</span>
                <span class="status-text status-${status}">${text}</span>
            `;
        }
    }

    /**
     * Show progress section
     */
    showProgress() {
        this.elements.progressSection.classList.add('visible');
    }

    /**
     * Hide progress section
     */
    hideProgress() {
        this.elements.progressSection.classList.remove('visible');
        this.elements.progressFill.style.width = '0%';
    }

    /**
     * Update progress bar
     */
    updateProgress(percent, text) {
        this.elements.progressFill.style.width = `${percent}%`;
        this.elements.progressText.textContent = text;
    }

    /**
     * Update statistics display
     */
    updateStats() {
        let totalOriginal = 0;
        let totalConverted = 0;

        this.images.forEach(imageData => {
            totalOriginal += imageData.file.size;
            if (imageData.convertedBlob) {
                totalConverted += imageData.convertedBlob.size;
            } else if (imageData.estimatedSize) {
                totalConverted += imageData.estimatedSize;
            }
        });

        this.elements.originalSize.textContent = this.formatSize(totalOriginal);
        this.elements.convertedSize.textContent = totalConverted > 0 ? this.formatSize(totalConverted) : '--';

        if (totalConverted > 0) {
            const saved = totalOriginal - totalConverted;
            const percent = Math.round((saved / totalOriginal) * 100);
            const sign = saved >= 0 ? '' : '+';
            this.elements.savedSize.textContent = `${sign}${this.formatSize(Math.abs(saved))} (${sign}${Math.abs(percent)}%)`;
            this.elements.savedSize.style.color = saved >= 0 ? 'var(--success-color)' : 'var(--danger-color)';
        } else {
            this.elements.savedSize.textContent = '--';
            this.elements.savedSize.style.color = '';
        }
    }

    /**
     * Format file size for display
     * @param {number} bytes 
     * @returns {string}
     */
    formatSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new ImageConverterApp();
});
