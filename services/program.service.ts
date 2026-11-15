import API from "./api.service"

// Endpoint paths stay /cycles: that is the Express server's contract.
// They become a `programs` table when the Supabase migration lands.
class ProgramService {

    getAllPrograms = () => {
        return API.get('/cycles')
    }

    getProgramById = (programId: any) => {
        return API.get(`/cycles/${programId}`)
    }

    newProgram = (programData: any) => {
        return API.post('/cycles/newCycle', programData)
    }

    addWorkoutToProgram = (programId: any, workoutId: any) => {
        return API.patch(`/cycles/${programId}/addWorkout`, workoutId)
    }

    deleteWorkoutFromProgram = (programId: any, indexData: any) => {
        return API.patch(`/cycles/${programId}/deleteWorkout`, indexData)
    }

    deleteProgram = (programId: any) => {
        return API.delete(`/cycles/${programId}`)
    }

}

export default new ProgramService
