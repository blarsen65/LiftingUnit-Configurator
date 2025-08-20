
import type { DesignSession } from '../types';

// Declare the global variables injected by the CDN scripts
declare var jspdf: any;

export const generatePdfSummary = (session: DesignSession, chartImageDataUrl?: string): { doc: any, fileName: string } => {
    const { pumpDesign, geometryResult, designName, designVersion, designNotes } = session;
    if (!geometryResult) {
        throw new Error("Cannot generate PDF without a calculated geometry.");
    }

    const doc = new jspdf.jsPDF();

    // 1. Header
    doc.setFontSize(22);
    doc.setTextColor(40);
    doc.text("Pump Design Summary", 14, 22);

    doc.setFontSize(12);
    doc.setTextColor(100);
    doc.text(`Design Name: ${designName || 'N/A'}`, 14, 32);
    doc.text(`Version: ${designVersion}`, 14, 38);
    doc.text(`Date Generated: ${new Date().toLocaleString()}`, 14, 44);

    // 2. Design Notes
    if(designNotes) {
        doc.setFontSize(14);
        doc.setTextColor(40);
        doc.text("Design Notes", 14, 56);
        doc.setFontSize(10);
        doc.setTextColor(100);
        const notes = doc.splitTextToSize(designNotes, 180); // wrap text
        doc.text(notes, 14, 62);
    }
    
    // 3. Key Operating Parameters Table
    const opParamsHead = [['Parameter', 'Value', 'Unit']];
    const opParamsBody = [
        ['Flow Rate', pumpDesign.flowRate.toFixed(1), 'm³/h'],
        ['Differential Pressure', pumpDesign.differentialPressure.toFixed(1), 'bar'],
        ['Total Head (Calculated)', geometryResult.performance.calculatedHead.toFixed(1), 'm'],
        ['Fluid Variant', pumpDesign.fluidVariant, ''],
        ['Temperature', pumpDesign.temperature, '°C'],
        ['Viscosity', pumpDesign.viscosity, 'cP'],
        ['Specific Gravity', pumpDesign.specificGravity, ''],
        ['Max Expected Particle Size', pumpDesign.maxParticleSizeMm, 'mm'],
        ['Solids Concentration', pumpDesign.solidsConcentrationPercent, '% vol'],
    ];

    (doc as any).autoTable({
        startY: designNotes ? 80 : 56,
        head: opParamsHead,
        body: opParamsBody,
        theme: 'striped',
        headStyles: { fillColor: [29, 78, 216] }, // primary-700
    });

    // 4. Key Design & Performance Results Table
    const resultsHead = [['Parameter', 'Value', 'Unit']];
    const resultsBody = [
        ['Stator Material', pumpDesign.statorMaterial, ''],
        ['Rotor Material', pumpDesign.rotorMaterial, ''],
        ['Selected Pump Length', geometryResult.physical.length.toFixed(2), 'm'],
        ['Selected Stator OD', geometryResult.physical.statorMinorDiameter.toFixed(3), 'm'],
        ['Total Power Requirement', geometryResult.performance.powerRequirement.toFixed(1), 'kW'],
        ['Operating Speed', geometryResult.performance.operatingRpm, 'RPM'],
        ['Pump Efficiency (Est.)', geometryResult.performance.efficiency.toFixed(1), '%'],
        ['Max Passable Particle Size', geometryResult.performance.maxPassableParticleSizeMm.toFixed(1), 'mm'],
        ['Clogging Risk Assessment', geometryResult.performance.cloggingRisk.level, ''],
    ];

     (doc as any).autoTable({
        head: resultsHead,
        body: resultsBody,
        theme: 'striped',
        headStyles: { fillColor: [29, 78, 216] }, // primary-700
    });

    // 5. Add performance curve page if image data is provided
    if (chartImageDataUrl) {
        doc.addPage();
        doc.setFontSize(18);
        doc.text("Performance Curves", 14, 22);
        
        // A4 page is 210mm wide. Use 180mm for the image width to leave margins.
        const imgWidth = 180;
        // The chart's aspect ratio is 500/300.
        const imgHeight = (imgWidth * 300) / 500;
        
        doc.addImage(chartImageDataUrl, 'PNG', 15, 40, imgWidth, imgHeight);
    }

    // 6. Return the PDF document object and filename
    const fileName = `${designName || 'Pump-Design'}_V${designVersion}_Summary.pdf`;
    return { doc, fileName };
};